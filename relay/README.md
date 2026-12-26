# Telemu-Vermittler

Kleiner Dienst für Zweitkamera und Community (Freunde, Teams, Liga, Events). Für die Kamera bringt er zwei Telemu-Programme über einen Kopplungscode zusammen.
Das Bild läuft **nicht** über den Server, sondern direkt zwischen den beiden PCs (WebRTC). Von der Kamera wird nichts gespeichert; die Community-Daten liegen in deinem eigenen Cloudflare-Konto.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Theed337/Telemu/tree/main/relay)

Nach dem Bereitstellen die Adresse (`telemu-relay.DEINNAME.workers.dev`) in Telemu unter „Broadcast & Baukasten“ eintragen.

Unter `/phone` liegt die Seite, mit der ein Handy als Kamera für Kopf-Tracking dient.
