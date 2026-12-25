import { useEffect, useRef, useState } from 'react'
import { showSignIn } from '../google'
import { useSession } from '../state'
import Dialog from '../ui/Dialog'

export default function SignIn() {
  const { signingIn, setSigningIn } = useSession()
  return signingIn ? <SignInDialog onClose={() => setSigningIn(false)} /> : null
}

function SignInDialog({ onClose }) {
  const { config, user, signIn } = useSession()
  const [problem, setProblem] = useState('')
  const button = useRef(null)

  useEffect(() => {
    if (!config.google_client_id) return
    showSignIn(config.google_client_id, button.current, (credential) => signIn(credential).catch((error) => setProblem(error.message)))
      .catch((error) => setProblem(error.message))
  }, [config, signIn])

  return (
    <Dialog title="Sign in to RAMS" onClose={onClose}>
      <p>{user ? 'Everything you’ve added as a guest moves into your account.' : 'Your sources and conversations are kept in your account.'}</p>
      {config.google_client_id
        ? <div ref={button} className="google-button" />
        : <p className="note">Google sign-in isn’t set up on this server yet. Add GOOGLE_CLIENT_ID to turn it on.</p>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </Dialog>
  )
}
