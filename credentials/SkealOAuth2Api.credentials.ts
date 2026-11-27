import type { ICredentialType, INodeProperties } from 'n8n-workflow';

export const SKEAL_BASE = 'https://skealbackend-production.up.railway.app/n8n';

export class SkealOAuth2Api implements ICredentialType {
  name = 'skealOAuth2Api';
  displayName = 'Skeal OAuth2 API';
  icon = {
    light: 'file:../nodes/SkealTrigger/skeal.svg',
    dark: 'file:../nodes/SkealTrigger/skeal.dark.svg',
  } as const;
  extends = ['oAuth2Api'];
  documentationUrl = 'https://github.com/SkealApp-Inc/n8n-nodes-skeal#connect-skeal';
  properties: INodeProperties[] = [
    { displayName: 'Grant Type', name: 'grantType', type: 'hidden', default: 'pkce' },
    { displayName: 'Authorization URL', name: 'authUrl', type: 'hidden', default: SKEAL_BASE + '/oauth/authorize' },
    { displayName: 'Access Token URL', name: 'accessTokenUrl', type: 'hidden', default: SKEAL_BASE + '/oauth/token' },
    { displayName: 'Client ID', name: 'clientId', type: 'string', default: '', required: true },
    { displayName: 'Authentication', name: 'authentication', type: 'hidden', default: 'body' },
    { displayName: 'Scope', name: 'scope', type: 'hidden', default: 'n8n:events' },
    { displayName: 'Auth URI Query Parameters', name: 'authQueryParameters', type: 'hidden', default: '' },
  ];
}

