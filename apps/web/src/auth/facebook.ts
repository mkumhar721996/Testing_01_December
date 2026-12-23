export type FacebookResult =
  | { status: 'connected'; accessToken: string }
  | { status: 'cancelled' }
  | { status: 'error' };

type FacebookLoginResponse = {
  status: string;
  authResponse?: { accessToken: string } | null;
};

type FacebookSdk = {
  init: (options: { appId: string; version: string; cookie?: boolean }) => void;
  login: (callback: (response: FacebookLoginResponse) => void) => void;
};

declare global {
  interface Window {
    FB?: FacebookSdk;
  }
}

const SDK_URL = 'https://connect.facebook.net/en_US/sdk.js';
const SDK_VERSION = 'v21.0';

let sdkLoading: Promise<FacebookSdk> | undefined;

function loadSdk(): Promise<FacebookSdk> {
  sdkLoading ??= new Promise<FacebookSdk>((resolve, reject) => {
    const appId = import.meta.env.VITE_FACEBOOK_APP_ID;
    if (!appId) {
      reject(new Error('VITE_FACEBOOK_APP_ID is not set'));
      return;
    }
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => {
      if (!window.FB) {
        reject(new Error('Facebook SDK did not load'));
        return;
      }
      window.FB.init({ appId, version: SDK_VERSION, cookie: true });
      resolve(window.FB);
    };
    script.onerror = () => reject(new Error('Facebook SDK failed to load'));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    sdkLoading = undefined;
    throw error;
  });
  return sdkLoading;
}

export async function startFacebookLogin(): Promise<FacebookResult> {
  try {
    const fb = await loadSdk();
    const response = await new Promise<FacebookLoginResponse>((resolve) => fb.login(resolve));
    if (response.authResponse) {
      return { status: 'connected', accessToken: response.authResponse.accessToken };
    }
    return response.status === 'unknown' ? { status: 'cancelled' } : { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}
