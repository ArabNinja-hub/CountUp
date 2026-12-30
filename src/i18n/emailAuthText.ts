import type { Language } from '../types';

/**
 * Plain words for the email front door: sign in, sign up, email code,
 * forgot password and the optional Google button.
 * English must stay simple and short, because shopkeepers read it on a phone.
 */
export interface EmailAuthCopy {
  subCreateEmail: string;
  subSignInEmail: string;
  msgEmailVerified: string;
  msgEmailVerifiedRegister: string;
  protectedEmail: string;
  emailLabel: string;
  passwordLabel: string;
  passwordHint: string;
  confirmPasswordLabel: string;
  passwordsDontMatch: string;
  termsPrefix: string;
  termsAnd: string;
  mustAcceptTerms: string;
  ctaCreateAccount: string;
  ctaSignIn: string;
  creatingAccount: string;
  signingIn: string;
  sendCodeInstead: string;
  forgotPassword: string;
  titleForgot: string;
  subForgot: string;
  sendResetLink: string;
  sendingResetLink: string;
  resetSent: string;
  titleNewPassword: string;
  subNewPassword: string;
  savePassword: string;
  savingPassword: string;
  googleBtn: string;
  googleNotReady: string;
  usePhoneInstead: string;
  useEmailInstead: string;
  codeSent: (email: string) => string;
  enterEmailFirst: string;
  passwordTooShort: string;
  emailCodeSent: string;
  backToEmail: string;
  newPasswordSaved: string;
  /** Label for the 6-digit code sent to an email inbox (the SMS label lives in authCopy). */
  otpEmailLabel: string;
  /** Word between the password sign-in and the Google button ("or"). */
  orDivider: string;
  /** "Repeat password" — used when confirming a new password, not a PIN. */
  confirmPasswordLabelAgain: string;
  /** Mismatch message for two new passwords (PINs have their own wording). */
  newPasswordsDontMatch: string;
  /** Shown beside the form when the shopkeeper is creating an account. */
  asideCreate: string;
  /** Shown beside the form when the shopkeeper is signing in. */
  asideSignIn: string;
  /** Keeps the session on this phone after the browser closes. */
  rememberLabel: string;
  rememberHint: string;
  /** Password strength words, weakest to strongest. */
  strengthWeak: string;
  strengthFair: string;
  strengthGood: string;
  strengthStrong: string;
  /** Title and subtitle for the email-code verification step. */
  titleVerifyEmail: string;
  subVerifyEmail: string;
  /** Optional full name collected at registration and saved to the user's profile. */
  fullNameLabel: string;
  fullNameRequired: string;
  /** Cross-links between sign-in and registration at the foot of the form. */
  newToCountUp: string;
  createAccountLink: string;
  alreadyHaveAccount: string;
  signInLink: string;
  /** Errors when saving the sign-up password after the email code is verified. */
  signupPasswordWeak: string;
  signupPasswordSessionExpired: string;
  signupPasswordSaveFailed: string;
  /** Shown while an email link is being settled into a session. */
  linkLoadingTitle: string;
  linkLoadingBody: string;
  /** Shown when a reset or confirmation link is expired or already used. */
  linkErrorTitle: string;
  linkErrorBody: string;
  getNewLink: string;
  /** Shown while a Google sign-in return is settling into a session. */
  oauthLoadingTitle: string;
  oauthLoadingBody: string;
  /** Shown when a Google sign-in return fails or times out. */
  oauthErrorTitle: string;
  oauthErrorBody: string;
}

export const emailAuthCopy: Record<Language, EmailAuthCopy> = {
  en: {
    subCreateEmail: 'Start managing your sales, stock and credit with CountUp.',
    subSignInEmail: 'Sign in to stay on top of your business.',
    msgEmailVerified: 'Email confirmed. Enter your 4-digit shop PIN to unlock your shop.',
    msgEmailVerifiedRegister: 'Email confirmed. Choose your shop name and 4-digit PIN.',
    protectedEmail: 'Protected by email one-time code',
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    passwordHint: 'Use at least 12 characters. Keep it secret.',
    confirmPasswordLabel: 'Repeat password',
    passwordsDontMatch: 'The two passwords do not match.',
    termsPrefix: 'I agree to the',
    termsAnd: 'and',
    mustAcceptTerms: 'Tick the box to agree to the terms before you continue.',
    ctaCreateAccount: 'Create account',
    ctaSignIn: 'Sign in',
    creatingAccount: 'Creating account…',
    signingIn: 'Signing in…',
    sendCodeInstead: 'Send me a 6-digit code instead',
    forgotPassword: 'Forgot your password?',
    titleForgot: 'Reset your password',
    subForgot: 'We will email you a link to set a new password.',
    sendResetLink: 'Send reset link',
    sendingResetLink: 'Sending link…',
    resetSent: 'Check your email. Open the link to set a new password.',
    titleNewPassword: 'Set a new password',
    subNewPassword: 'Choose a password you have not used before.',
    savePassword: 'Save new password',
    savingPassword: 'Saving…',
    googleBtn: 'Continue with Google',
    googleNotReady: 'Google sign-in is not ready yet. Use your email for now.',
    usePhoneInstead: 'Use a phone number instead',
    useEmailInstead: 'Use an email address instead',
    codeSent: (email) => `We sent a 6-digit code to ${email}.`,
    enterEmailFirst: 'Enter your email address first.',
    passwordTooShort: 'Use at least 12 characters for your password.',
    emailCodeSent: 'Code sent. Check your email inbox and the spam folder.',
    backToEmail: 'Back to email',
    newPasswordSaved: 'New password saved. Open your shop below.',
    otpEmailLabel: '6-digit code',
    orDivider: 'or',
    confirmPasswordLabelAgain: 'Repeat new password',
    newPasswordsDontMatch: 'The two new passwords do not match.',
    asideCreate:
      'Set up your shop book once. Record sales, stock and credit every day, even when the network is down.',
    asideSignIn: 'Your records stay on this phone and sync when the network returns.',
    rememberLabel: 'Remember me on this phone',
    rememberHint: 'Stay signed in after you close the browser.',
    strengthWeak: 'Weak',
    strengthFair: 'Fair',
    strengthGood: 'Good',
    strengthStrong: 'Strong',
    titleVerifyEmail: 'Verify your email',
    subVerifyEmail: 'Enter the 6-digit code we sent to your inbox.',
    fullNameLabel: 'Full name',
    fullNameRequired: 'Enter your full name.',
    newToCountUp: 'New to CountUp?',
    createAccountLink: 'Create an account',
    alreadyHaveAccount: 'Already have an account?',
    signInLink: 'Sign in',
    signupPasswordWeak: 'Choose a longer, stronger password: at least 12 characters.',
    signupPasswordSessionExpired: 'Your sign-up session has ended. Get a new code, then try again.',
    signupPasswordSaveFailed: 'We could not save your password right now. Try again in a minute.',
    linkLoadingTitle: 'Opening your link',
    linkLoadingBody: 'Please wait while we check your link.',
    linkErrorTitle: 'This link no longer works',
    linkErrorBody: 'This link has expired or was already used. Get a new link to continue.',
    getNewLink: 'Get a new link',
    oauthLoadingTitle: 'Signing you in with Google',
    oauthLoadingBody: 'Please wait while we open your account.',
    oauthErrorTitle: 'Google sign-in did not finish',
    oauthErrorBody: 'We could not sign you in with Google. Tap Continue with Google to try again.',
  },
  bem: {
    subCreateEmail: 'Moneni amalonda, ifipe ne makongole mu cimo. Mwakonzya mu mineti imo.',
    subSignInEmail: 'Icitalo cenu cikonzeka. Ingileni ne imeyili ne password.',
    msgEmailVerified: 'Imeyili yasuminishwa. Ingisheni PIN ya manambala 4 pakwisula shopu.',
    msgEmailVerifiedRegister:
      'Imeyili yasuminishwa. Saleni ishina lye shopu ne PIN ya manambala 4.',
    protectedEmail: 'Icingililwa ne code ya imeyili',
    emailLabel: 'Imeyili',
    passwordLabel: 'Password',
    passwordHint: 'Bomfisheni amabala 12 nangako. Mwisambilile umuntu.',
    confirmPasswordLabel: 'Bwelezeleni password',
    passwordsDontMatch: 'Ama password yabili tayafwanana.',
    termsPrefix: 'Ndakumininko ku',
    termsAnd: 'ne',
    mustAcceptTerms: 'Cekeleni ibokoshi pakusumina amafyo asele mukupitilila.',
    ctaCreateAccount: 'Pangeni akaunti',
    ctaSignIn: 'Ingileni',
    creatingAccount: 'Tupanga akaunti…',
    signingIn: 'Twingila…',
    sendCodeInstead: 'Ntumeni code ya manambala 6',
    forgotPassword: 'Mwalaba password?',
    titleForgot: 'Pinduleni password',
    subForgot: 'Tukatumina link ku imeyili pakubika password ipya.',
    sendResetLink: 'Tumeni link',
    sendingResetLink: 'Tutuma link…',
    resetSent: 'Moneni imeyili. Isuleni link pakubika password ipya.',
    titleNewPassword: 'Bikeni password ipya',
    subNewPassword: 'Saleni password imo musha bomba kale.',
    savePassword: 'Bikeni password ipya',
    savingPassword: 'Tubika…',
    googleBtn: 'Endeleni ne Google',
    googleNotReady: 'Ukwingila ne Google takwaishiba. Bomfisheni imeyili.',
    usePhoneInstead: 'Bomfisheni inombolo ya foni',
    useEmailInstead: 'Bomfisheni imeyili',
    codeSent: (email) => `Tatumine code ya manambala 6 ku ${email}.`,
    enterEmailFirst: 'Ingisheni imeyili yenu ku ntanshi.',
    passwordTooShort: 'Bomfisheni amabala 12 nangako pa password.',
    emailCodeSent: 'Code yatumwa. Moneni imeyili ne spam.',
    backToEmail: 'Bweleleni ku imeyili',
    newPasswordSaved: 'Password ipya yabikwa. Isuleni shopu muno.',
    otpEmailLabel: 'Code ya manambala 6',
    orDivider: 'nelyo',
    confirmPasswordLabelAgain: 'Bwelezeleni password ipya',
    newPasswordsDontMatch: 'Ama password yabili yapya tayafwanana.',
    asideCreate:
      'Bikeni icitalo ca malonda kapamo. Lembeni amalonda, ifipe ne makongole cila bushiku, nangu tapali neti.',
    asideSignIn: 'Ifyebo fyenu fishala pa foni iyi kabili filebikwa nga neti yabwela.',
    rememberLabel: 'Nkumbukeni pa foni iyi',
    rememberHint: 'Mukalekeleke ukwingila nge mwasula browser.',
    strengthWeak: 'Tacilimba',
    strengthFair: 'Cilipo',
    strengthGood: 'Cilabwino',
    strengthStrong: 'Cakosa',
    titleVerifyEmail: 'Suminisheni imeyili yenu',
    subVerifyEmail: 'Ingisheni code ya manambala 6 iyo twatuma ku imeyili.',
    fullNameLabel: 'Ishina lyenu lyonse',
    fullNameRequired: 'Ingisheni ishina lyenu lyonse.',
    newToCountUp: 'Mushaishibisha CountUp?',
    createAccountLink: 'Pangeni akaunti',
    alreadyHaveAccount: 'Muli ne akaunti kale?',
    signInLink: 'Ingileni',
    signupPasswordWeak: 'Saleni password iitali kabiliba icakosa: amabala 12 nangako.',
    signupPasswordSessionExpired:
      'Session yenu ya kulembesha yapwa. Pokeni code ipya, kabili mukeceshe.',
    signupPasswordSaveFailed:
      'Twalefwa ukubika password yenu nomba. Kesesheni mukanda umo, kabili mukeceshe.',
    linkLoadingTitle: 'Twasula link yenu',
    linkLoadingBody: 'Loleni ficitike nga tulecesha link yenu.',
    linkErrorTitle: 'Link iyi tayakweza kubomba',
    linkErrorBody: 'Link iyi yapwa nangwa yabomfiwa kale. Pokeni link ipya pakupitilila.',
    getNewLink: 'Pokeni link ipya',
    oauthLoadingTitle: 'Twingila ne Google',
    oauthLoadingBody: 'Loleni ficitike nga twasula akaunti yenu.',
    oauthErrorTitle: 'Ukwingila ne Google takwapwa',
    oauthErrorBody:
      'Twalefwa ukwingila ne Google. Cindikeni "Endeleni ne Google" kabili mukeceshe.',
  },
  nya: {
    subCreateEmail: 'Onani malonda, katundu ndi mangawa pamodzi. Zimatenga mphindi imodzi.',
    subSignInEmail: 'Sitolo yanu yakonzeka. Lowani ndi imelo ndi password.',
    msgEmailVerified: 'Imelo yatsimikizidwa. Lowetsani PIN ya manambala 4 kuti mutsegule sitolo.',
    msgEmailVerifiedRegister:
      'Imelo yatsimikizidwa. Sankhani dzina la sitolo ndi PIN ya manambala 4.',
    protectedEmail: 'Kutetezedwa ndi code ya imelo',
    emailLabel: 'Imelo',
    passwordLabel: 'Password',
    passwordHint: 'Gwiritsani zilembo 12 kapena zambiri. Musauze aliyense.',
    confirmPasswordLabel: 'Bwerezani password',
    passwordsDontMatch: 'Ma password awiriwa sakufanana.',
    termsPrefix: 'Ndikuvomereza',
    termsAnd: 'ndi',
    mustAcceptTerms: 'Chongani bokosi kuvomereza malamulo musanapitirize.',
    ctaCreateAccount: 'Pangani akaunti',
    ctaSignIn: 'Lowani',
    creatingAccount: 'Tikupanga akaunti…',
    signingIn: 'Tikulowa…',
    sendCodeInstead: 'Tumizani code ya manambala 6',
    forgotPassword: 'Mwayiwala password?',
    titleForgot: 'Bwezerani password',
    subForgot: 'Tikutumizirani link ku imelo kuti mukakhazikitsa password yatsopano.',
    sendResetLink: 'Tumizani link',
    sendingResetLink: 'Tikutumiza link…',
    resetSent: 'Onani imelo. Tsegulani link kuti mukakhazikitsa password yatsopano.',
    titleNewPassword: 'Khazikitsani password yatsopano',
    subNewPassword: 'Sankhani password imene simunagwiritsepo ntchito.',
    savePassword: 'Sungani password yatsopano',
    savingPassword: 'Tikusunga…',
    googleBtn: 'Pitirizani ndi Google',
    googleNotReady: 'Kulowa ndi Google sikunakonzeke. Gwiritsani imelo.',
    usePhoneInstead: 'Gwiritsani nambala ya foni',
    useEmailInstead: 'Gwiritsani imelo',
    codeSent: (email) => `Tatumiza code ya manambala 6 ku ${email}.`,
    enterEmailFirst: 'Lowetsani imelo yanu kaye.',
    passwordTooShort: 'Gwiritsani zilembo 12 kapena zambiri pa password.',
    emailCodeSent: 'Code yatumizidwa. Onani imelo ndi spam.',
    backToEmail: 'Bwererani ku imelo',
    newPasswordSaved: 'Password yatsopano yasungidwa. Tsegulani sitolo pansipa.',
    otpEmailLabel: 'Code ya manambala 6',
    orDivider: 'kapena',
    confirmPasswordLabelAgain: 'Bwerezani password yatsopano',
    newPasswordsDontMatch: 'Ma password awiri atsopano sakugwirizana.',
    asideCreate:
      'Konzani buku la sitolo kamodzi. Lembani malonda, katundu ndi mangawa tsiku lililonse, ngakhale palibe net.',
    asideSignIn: 'Zolembedwa zanu zimakhala pa foni pano ndipo zimasungidwa net ikabweranso.',
    rememberLabel: 'Mundikumbukire pa foni iyi',
    rememberHint: 'Mudzalowa mwamwini mukatsegula browser.',
    strengthWeak: 'Yofooka',
    strengthFair: "Yabwino pang'ono",
    strengthGood: 'Yabwino',
    strengthStrong: 'Yolimba',
    titleVerifyEmail: 'Tsimikizani imelo yanu',
    subVerifyEmail: 'Lowetsani code ya manambala 6 imene tidatumiza ku imelo.',
    fullNameLabel: 'Dzina lanu lonse',
    fullNameRequired: 'Lowetsani dzina lanu lonse.',
    newToCountUp: 'Simunagwiritse ntchito CountUp?',
    createAccountLink: 'Pangani akaunti',
    alreadyHaveAccount: 'Muli ndi akaunti kale?',
    signInLink: 'Lowani',
    signupPasswordWeak:
      'Sankhani password yotalikirapo komanso yolimba: zilembo 12 kapena zambiri.',
    signupPasswordSessionExpired:
      'Session yanu yolembetsa yatha. Pezani code yatsopano, ndiyeno yesaninso.',
    signupPasswordSaveFailed: 'Sitinathe kusunga password yanu pano. Yesaninso mu mphindi imodzi.',
    linkLoadingTitle: 'Tikutsegula link yanu',
    linkLoadingBody: "Chonde dikirani tikamayang'ana link yanu.",
    linkErrorTitle: 'Link iyi siyigwira ntchito',
    linkErrorBody:
      'Link iyi yatha kapena yagwiritsidwa kale ntchito. Pezani link yatsopano kuti mupitirize.',
    getNewLink: 'Pezani link yatsopano',
    oauthLoadingTitle: 'Tikukulowetsa ndi Google',
    oauthLoadingBody: "Chonde dikirani tikamayang'ana akaunti yanu.",
    oauthErrorTitle: 'Kulowa ndi Google sikunamalizike',
    oauthErrorBody:
      'Sitinathe kukulowetsani ndi Google. Dinani "Pitirizani ndi Google" ndi kuyesanso.',
  },
};
