import { strings } from '@/i18n';

const s = strings({
  pt: {
    badCredentials: 'O email ou a palavra-passe não estão corretos.',
    notConfirmed: 'Confirma o teu email antes de entrar.',
    weakPassword: 'Escolhe uma palavra-passe mais forte, com pelo menos 8 caracteres.',
    samePassword: 'Escolhe uma palavra-passe diferente da anterior.',
    exists: 'Não foi possível criar a conta. Experimenta iniciar sessão ou recuperar o acesso.',
    tooMany: 'Foram feitas demasiadas tentativas. Aguarda um pouco e tenta novamente.',
    appleUnavailable: 'O acesso Apple não está disponível neste dispositivo.',
    appleFailed: 'Não foi possível confirmar o acesso Apple. Tenta novamente.',
    methodUnavailable: 'Este método de acesso ainda não está disponível.',
    notConfigured: 'Não foi possível ligar ao serviço de autenticação.',
    linkExpired: 'O link expirou ou foi aberto noutro dispositivo. Pede um novo nesta app.',
    waitBefore: 'Aguarda um pouco antes de tentar novamente.',
    generic: 'Não foi possível concluir. Verifica a ligação à internet e tenta novamente.',
  },
  en: {
    badCredentials: 'The email or password is incorrect.',
    notConfirmed: 'Confirm your email before signing in.',
    weakPassword: 'Choose a stronger password with at least 8 characters.',
    samePassword: 'Choose a password different from the previous one.',
    exists: 'Couldn’t create the account. Try signing in or recovering access.',
    tooMany: 'Too many attempts. Wait a moment and try again.',
    appleUnavailable: 'Apple sign-in isn’t available on this device.',
    appleFailed: 'Couldn’t confirm your Apple sign-in. Try again.',
    methodUnavailable: 'This sign-in method isn’t available yet.',
    notConfigured: 'Couldn’t connect to the sign-in service.',
    linkExpired: 'The link has expired or was opened on another device. Request a new one in this app.',
    waitBefore: 'Wait a moment before trying again.',
    generic: 'Couldn’t complete that. Check your internet connection and try again.',
  },
  es: {
    badCredentials: 'El email o la contraseña no son correctos.',
    notConfirmed: 'Confirma tu email antes de entrar.',
    weakPassword: 'Elige una contraseña más segura, de al menos 8 caracteres.',
    samePassword: 'Elige una contraseña distinta de la anterior.',
    exists: 'No se ha podido crear la cuenta. Prueba a iniciar sesión o a recuperar el acceso.',
    tooMany: 'Se han hecho demasiados intentos. Espera un poco y vuelve a intentarlo.',
    appleUnavailable: 'El acceso con Apple no está disponible en este dispositivo.',
    appleFailed: 'No se ha podido confirmar el acceso con Apple. Vuelve a intentarlo.',
    methodUnavailable: 'Este método de acceso aún no está disponible.',
    notConfigured: 'No se ha podido conectar con el servicio de autenticación.',
    linkExpired: 'El enlace ha caducado o se ha abierto en otro dispositivo. Pide uno nuevo en esta app.',
    waitBefore: 'Espera un poco antes de volver a intentarlo.',
    generic: 'No se ha podido completar. Comprueba la conexión a internet y vuelve a intentarlo.',
  },
  fr: {
    badCredentials: 'L’e-mail ou le mot de passe est incorrect.',
    notConfirmed: 'Confirme ton e-mail avant de te connecter.',
    weakPassword: 'Choisis un mot de passe plus fort, d’au moins 8 caractères.',
    samePassword: 'Choisis un mot de passe différent du précédent.',
    exists: 'Impossible de créer le compte. Essaie de te connecter ou de récupérer l’accès.',
    tooMany: 'Trop de tentatives. Patiente un peu et réessaie.',
    appleUnavailable: 'La connexion Apple n’est pas disponible sur cet appareil.',
    appleFailed: 'Impossible de confirmer la connexion Apple. Réessaie.',
    methodUnavailable: 'Cette méthode de connexion n’est pas encore disponible.',
    notConfigured: 'Impossible de joindre le service d’authentification.',
    linkExpired: 'Le lien a expiré ou a été ouvert sur un autre appareil. Demandes-en un nouveau dans cette app.',
    waitBefore: 'Patiente un peu avant de réessayer.',
    generic: 'Impossible de terminer. Vérifie ta connexion internet et réessaie.',
  },
  de: {
    badCredentials: 'E-Mail-Adresse oder Passwort ist falsch.',
    notConfirmed: 'Bestätige deine E-Mail-Adresse, bevor du dich anmeldest.',
    weakPassword: 'Wähle ein stärkeres Passwort mit mindestens 8 Zeichen.',
    samePassword: 'Wähle ein anderes Passwort als das bisherige.',
    exists: 'Das Konto konnte nicht erstellt werden. Versuche dich anzumelden oder den Zugang wiederherzustellen.',
    tooMany: 'Zu viele Versuche. Warte kurz und versuche es erneut.',
    appleUnavailable: 'Die Anmeldung mit Apple ist auf diesem Gerät nicht verfügbar.',
    appleFailed: 'Die Anmeldung mit Apple konnte nicht bestätigt werden. Versuche es erneut.',
    methodUnavailable: 'Diese Anmeldemethode ist noch nicht verfügbar.',
    notConfigured: 'Keine Verbindung zum Anmeldedienst möglich.',
    linkExpired: 'Der Link ist abgelaufen oder wurde auf einem anderen Gerät geöffnet. Fordere in dieser App einen neuen an.',
    waitBefore: 'Warte kurz, bevor du es erneut versuchst.',
    generic: 'Das hat nicht geklappt. Prüfe deine Internetverbindung und versuche es erneut.',
  },
  it: {
    badCredentials: 'L’email o la password non sono corretti.',
    notConfirmed: 'Conferma la tua email prima di accedere.',
    weakPassword: 'Scegli una password più sicura, di almeno 8 caratteri.',
    samePassword: 'Scegli una password diversa dalla precedente.',
    exists: 'Impossibile creare l’account. Prova ad accedere o a recuperare l’accesso.',
    tooMany: 'Troppi tentativi. Aspetta un po’ e riprova.',
    appleUnavailable: 'L’accesso con Apple non è disponibile su questo dispositivo.',
    appleFailed: 'Impossibile confermare l’accesso con Apple. Riprova.',
    methodUnavailable: 'Questo metodo di accesso non è ancora disponibile.',
    notConfigured: 'Impossibile collegarsi al servizio di autenticazione.',
    linkExpired: 'Il link è scaduto o è stato aperto su un altro dispositivo. Richiedine uno nuovo in questa app.',
    waitBefore: 'Aspetta un po’ prima di riprovare.',
    generic: 'Impossibile completare. Controlla la connessione a internet e riprova.',
  },
});

export function authErrorMessage(error: unknown): string {
  const value = error as { code?: string; message?: string; status?: number } | null;
  const code = value?.code ?? value?.message;
  switch (code) {
    case 'invalid_credentials': return s.badCredentials;
    case 'email_not_confirmed': return s.notConfirmed;
    case 'weak_password': return s.weakPassword;
    case 'same_password': return s.samePassword;
    case 'user_already_exists': return s.exists;
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return s.tooMany;
    case 'apple_unavailable': return s.appleUnavailable;
    case 'invalid_apple_response': return s.appleFailed;
    case 'provider_disabled':
    case 'validation_failed': return s.methodUnavailable;
    case 'auth_not_configured': return s.notConfigured;
    case 'invalid_callback':
    case 'flow_state_not_found':
    case 'flow_state_expired':
    case 'bad_code_verifier':
    case 'otp_expired': return s.linkExpired;
    default:
      if (value?.status === 429) return s.waitBefore;
      return s.generic;
  }
}
