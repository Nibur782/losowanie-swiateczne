# Świąteczne losowanie

Strona do losowania prezentów dla 16 osób. Link wysyłasz na grupę na WhatsAppie.

- `public/index.html` - strona dla rodziny (wybór imienia, „Tak, losuję”, wynik)
- `public/admin.html` - panel organizatora pod adresem `/admin` (start, kto już losował, przypomnienie wyniku jednej osoby, reset)
- `api/` - zapis losowania w Vercel Blob

## Uruchomienie na Vercelu (darmowo, adres *.vercel.app)

1. Nowy projekt w Vercelu z tego folderu (import repozytorium z GitHuba albo `npx vercel deploy --prod` w tym folderze). Framework: Other, Output Directory: `public`.
2. Storage → Create → Blob, dostęp **Private**, region Frankfurt → Connect do projektu.
3. Settings → Environment Variables → `ADMIN_PASSWORD` = Twoje hasło do panelu.
4. Redeploy, żeby projekt widział magazyn i hasło.

## Test przed wysłaniem rodzinie

1. Wejdź na `/admin`, zaloguj się, kliknij „Rozpocznij losowanie”.
2. Na telefonie wylosuj za 2-3 osoby, spróbuj losować drugi raz tym samym imieniem.
3. W panelu sprawdź, czy widać, kto losował, i czy „Pokaż wynik” się zgadza.
4. Kliknij „Losuj od nowa” - to kasuje testy i losuje nowe pary. Dopiero wtedy wyślij link.
