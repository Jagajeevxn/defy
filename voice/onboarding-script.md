# KAMAI voice-first onboarding

Many gig riders have low literacy and onboard better by phone than by form.
The frontend reads these scripts with the browser speech API (no key needed);
production uses ElevenLabs text-to-speech with the same texts.

## English (en-US)
> Welcome to Kamai. Upload your UPI statement. We will score your income
> stability and show you loans at twelve to twenty four percent interest.
> No documents. No collateral. Your credit history stays yours.
>
> Tap borrow, and your next payout will repay the loan automatically.
> Your statement never leaves your phone — only a fingerprint of it goes
> on-chain, so you can prove it later and nobody can read it.

## Hindi (hi-IN)
> Kamai mein swagat hai. Apna UPI statement upload karein. Hum aapki aay ki
> sthirta ka score banayenge aur baarah se chaubis pratishat byaj par loan
> dikhayenge. Koi kagaz nahi. Koi guarantor nahi.
>
> Loan lete hi, aapka agla payment khud loan chuka dega. Aapka statement
> aapke phone se bahar nahi jayega — sirf uska angutha-nishan blockchain
> par jayega.

## Tamil (ta-IN)
> Kamai-il valkaten. Unnum UPI statement-ay upload pannunga. Unnum veettum
> sthirathai maarku seiya vendum. Yezhu solli — pazham kaanatthai
> vaangavum vendaam, aanaikalum vendaam. Unnum credit veetradam
> unnumaithan.

## ElevenLabs production integration
1. Create an account and a voice (one per language) in ElevenLabs.
2. `ELEVENLABS_API_KEY` in `.env` (see `.env.example`).
3. Call `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}` with
   the text above, `Accept: audio/mpeg`, and cache the returned MP3 per
   language — onboarding audio is static, so it is generated once at build
   time, not per user.
4. The frontend's voice buttons already fall back to `speechSynthesis`
   when no cached audio is present.

This targets the ElevenLabs prize: "Best project built with ElevenLabs"
(3 months of Scale per member). The hackathon demo works with zero keys.
