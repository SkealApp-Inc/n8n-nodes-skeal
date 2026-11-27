# Skeal for n8n

**Skeal Trigger** starts an n8n workflow when the selected event occurs in a [Skeal](https://skeal.app) programme.

## Install

Search for **Skeal Trigger** in the n8n node panel once the package has been verified. On self-hosted n8n, you can also install the published package `n8n-nodes-skeal` through **Settings → Community Nodes**. [n8n installation guide](https://docs.n8n.io/integrations/community-nodes/installation-and-management/)

To test a source checkout on your own n8n instance, run `npm ci` and `npm run build`. Install the generated `dist/` as a private extension. [Private extension guide](https://docs.n8n.io/connect/create-nodes/deploy-your-node/install-private-nodes/)

## Connect Skeal

1. Add **Skeal Trigger** in n8n. Create a **Skeal OAuth2 API** credential and copy the **OAuth Redirect URL** shown by n8n.
2. In [Skeal → Integrations → n8n](https://app.skeal.app/integrations?integration=n8n), select your programme and enter that exact URL under **Instances n8n**. Copy the generated **Client ID** and **Client Secret**. Skeal displays the secret once.
3. Paste these values into the n8n credential and select **Connect my account**. Sign in to Skeal as the programme owner and approve the requested access.

Skeal binds each credential to one programme and one HTTPS n8n instance. Use the same public origin and base path for the n8n editor and webhook endpoints. Credentials use OAuth 2.0 with PKCE and can be reused by workflows for the selected programme. Removing an instance in Skeal revokes all its authorizations and subscriptions. If a connection goes 90 days without a token refresh, reconnect it and reactivate its workflows.

## Run a workflow

Choose an **Event** in **Skeal Trigger** and add your action. To test, select **Listen for test event** in n8n and perform the matching action in the connected Skeal programme. Save and activate the workflow for ongoing delivery. Each trigger subscribes to its selected event automatically.

| Category | Events |
| --- | --- |
| Enrollments | `enrollment.created`, `enrollment.dropped` |
| Members | `member.discord_connected` |
| Progress | `lesson.completed` and `module.completed` via the API, `progress.node_completed` |
| Payments | `payment.succeeded`, `payment.failed`, `payment.refunded` |
| Calendar | `calendar.event_created`, `calendar.event_deleted`, `calendar.event_started`, `calendar.event_ended` |

The output contains `id`, `event`, `created_at`, `programme_id` and an event-specific `data` object. **New Enrollment** is the default for new and existing workflows. For example, with the Google Sheets **Append Row** action, map `{{$json.data.enrollment_id}}` and `{{$json.data.programme_title}}` to spreadsheet columns.

If the redirect is rejected, compare the OAuth Redirect URL in n8n against the URL registered in Skeal. If workflow activation reports an invalid webhook URL, check the HTTPS origin, public webhook URL and n8n endpoint paths. After revoking a credential, reconnect it and activate the workflow again.

## Development

```sh
npm ci
npm run lint
npm run build
npm run dev
```

See the [MIT license](LICENSE) and [Skeal support](https://skeal.app).
