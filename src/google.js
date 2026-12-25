// Google sign-in and Drive access. The script is only loaded when someone asks for one of them.

let loading = null
function load() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = () => resolve(window.google.accounts)
    script.onerror = () => {
      loading = null
      reject(new Error("Couldn't load Google sign-in. An ad blocker may be stopping it."))
    }
    document.head.append(script)
  })
  return loading
}

export async function showSignIn(clientId, element, onCredential) {
  const accounts = await load()
  accounts.id.initialize({ client_id: clientId, callback: (reply) => onCredential(reply.credential) })
  accounts.id.renderButton(element, { theme: 'outline', size: 'large', shape: 'rectangular', text: 'continue_with', width: 280 })
}

/** Asks for read-only Drive access. The token lasts about an hour and is never saved here or on the server. */
export async function driveToken(clientId) {
  const accounts = await load()
  return new Promise((resolve, reject) => {
    accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      callback: (reply) => reply.access_token ? resolve(reply.access_token) : reject(new Error('Google Drive was not connected.')),
      error_callback: () => reject(new Error('Google Drive was not connected.')),
    }).requestAccessToken()
  })
}
