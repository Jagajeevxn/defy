# TrustTrail voice-first consent (ElevenLabs)

Families should hear what they are consenting to, in their own language,
before any request is raised. The frontend speaks these scripts with the
browser speech API (no key needed); production uses ElevenLabs.

## English (en-US)
> Your hospital will sign to confirm this case. We will only show a
> fingerprint of the bill — never your medical records. If money is left
> over, it will follow the rule shown before anyone donates. You can
> cancel the request at any time before it is funded.

## Tamil (ta-IN)
> Unnum asupathri indha vizhavai urutchae seyyum. Unnum medical records
> on-chain eduthukkuvendam. Muthalaiyum meedhu, kashu surplus vilaiyin
> mukkiyam vazhi seyyum. Nee isaiyile, kadan vilangalamaiyo, endru
> neenga poru.

## Production notes
1. Create one ElevenLabs voice per language; `ELEVENLABS_API_KEY` in `.env`.
2. Generate the MP3s once at build time (the texts are static) and cache
   them; the frontend falls back to `speechSynthesis` when no audio is
   present. The hackathon demo works with zero keys.
3. Voice is optional per the brief — the consent flow must also work as
   text for users without phones or low connectivity (NGO volunteers
   help them).
