import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  IHookFunctions, INodeType, INodeTypeDescription, IWebhookFunctions, IWebhookResponseData, JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { SKEAL_BASE } from '../../credentials/SkealOAuth2Api.credentials';

const subscriptions = SKEAL_BASE + '/triggers/subscriptions';
const defaultEvent = 'enrollment.created';
const eventOptions = [
  { name: 'Calendar Event Created', value: 'calendar.event_created' },
  { name: 'Calendar Event Deleted', value: 'calendar.event_deleted' },
  { name: 'Calendar Event Ended', value: 'calendar.event_ended' },
  { name: 'Calendar Event Started', value: 'calendar.event_started' },
  { name: 'Course Node Completed', value: 'progress.node_completed' },
  { name: 'Discord Account Connected', value: 'member.discord_connected' },
  { name: 'Enrollment Ended', value: 'enrollment.dropped' },
  { name: 'Lesson Completed via API', value: 'lesson.completed' },
  { name: 'Module Completed via API', value: 'module.completed' },
  { name: 'New Enrollment', value: 'enrollment.created' },
  { name: 'Payment Failed', value: 'payment.failed' },
  { name: 'Payment Refunded', value: 'payment.refunded' },
  { name: 'Payment Succeeded', value: 'payment.succeeded' },
];

type Subscription = { id: string; secret: string };
type RemoteSubscription = Subscription & { url: string; events: string[] };

async function request(context: IHookFunctions, method: 'GET' | 'POST' | 'DELETE', id?: string, body?: { url: string; event: string }) {
  return await context.helpers.httpRequestWithAuthentication.call(context, 'skealOAuth2Api', {
    method,
    url: id ? subscriptions + '/' + encodeURIComponent(id) : subscriptions,
    json: true,
    ...(body ? { body } : {}),
  }) as RemoteSubscription;
}

function storedSubscriptions(context: IHookFunctions) {
  const data = context.getWorkflowStaticData('node');
  return (data.skealSubscriptions ??= {}) as Record<string, Subscription>;
}

function matchesSubscription(hook: RemoteSubscription, url: string, event: string) {
  return hook?.url === url && Array.isArray(hook.events) && hook.events.length === 1 && hook.events[0] === event;
}

function storeSubscription(context: IHookFunctions, url: string, event: string, hook: RemoteSubscription) {
  if (typeof hook?.id !== 'string' || !hook.id || typeof hook.secret !== 'string' ||
      !/^[0-9a-f]{48}$/.test(hook.secret) || !matchesSubscription(hook, url, event)) {
    throw new NodeOperationError(context.getNode(), 'Skeal returned an invalid webhook subscription.');
  }
  storedSubscriptions(context)[url] = { id: hook.id, secret: hook.secret };
}

export class SkealTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Skeal Trigger',
    name: 'skealTrigger',
    icon: { light: 'file:skeal.svg', dark: 'file:skeal.dark.svg' },
    group: ['trigger'],
    version: 1,
    subtitle: '={{$parameter["event"]}}',
    description: 'Starts the workflow when the selected event occurs in a Skeal programme',
    defaults: { name: 'Skeal Trigger' },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'skealOAuth2Api', required: true }],
    webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
    properties: [{
      displayName: 'Event',
      name: 'event',
      type: 'options',
      options: eventOptions,
      default: defaultEvent,
    }],
  };

  webhookMethods = {
    default: {
      async checkExists(this: IHookFunctions) {
        const url = this.getNodeWebhookUrl('default');
        if (!url) return false;
        const hooks = storedSubscriptions(this);
        if (!hooks[url]?.id) return false;
        const event = this.getNodeParameter('event', defaultEvent) as string;
        try {
          const hook = await request(this, 'GET', hooks[url].id);
          if (!matchesSubscription(hook, url, event)) return false;
          storeSubscription(this, url, event, hook);
          return true;
        } catch (error) {
          const failure = error as { httpCode?: string; statusCode?: number; response?: { status?: number } };
          if (Number(failure.httpCode ?? failure.statusCode ?? failure.response?.status) === 404) return false;
          throw new NodeApiError(this.getNode(), error as JsonObject);
        }
      },
      async create(this: IHookFunctions) {
        const url = this.getNodeWebhookUrl('default');
        if (!url) throw new NodeOperationError(this.getNode(), 'Set the public HTTPS webhook URL for your n8n instance.');
        const event = this.getNodeParameter('event', defaultEvent) as string;
        const hook = await request(this, 'POST', undefined, { url, event });
        storeSubscription(this, url, event, hook);
        return true;
      },
      async delete(this: IHookFunctions) {
        const url = this.getNodeWebhookUrl('default');
        if (!url) return true;
        const hooks = storedSubscriptions(this);
        if (hooks[url]?.id) {
          await request(this, 'DELETE', hooks[url].id);
          delete hooks[url];
        }
        return true;
      },
    },
  };

  async webhook(this: IWebhookFunctions & { getWebhookResourceUrl?(name: 'default'): string | undefined }): Promise<IWebhookResponseData> {
    const url = this.getWebhookResourceUrl?.('default') ?? this.getNodeWebhookUrl('default');
    const hooks = this.getWorkflowStaticData('node').skealSubscriptions as Record<string, Subscription> | undefined;
    const secret = url ? hooks?.[url]?.secret : undefined;
    const { rawBody } = this.getRequestObject();
    const signature = this.getHeaderData()['x-trust-signature'];
    const validSignature = secret && typeof signature === 'string' && /^sha256=[0-9a-f]{64}$/.test(signature) &&
      (Buffer.isBuffer(rawBody) || typeof rawBody === 'string') &&
      timingSafeEqual(Buffer.from(signature.slice(7), 'hex'), createHmac('sha256', secret).update(rawBody).digest());
    if (!validSignature) {
      this.getResponseObject().status(401).end();
      return { noWebhookResponse: true };
    }

    const body = this.getBodyData();
    if (body.event !== this.getNodeParameter('event', defaultEvent)) return { webhookResponse: 'OK' };
    return { workflowData: [this.helpers.returnJsonArray([body])] };
  }
}

