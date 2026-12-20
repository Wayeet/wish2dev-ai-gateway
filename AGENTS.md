# Inhalt der Anwendung
Die Anwendung soll ein Dashboard für die AI-Nutzung einer Litellm-Instanz sein. Im hIntergrund läuft ein Litellm. Die URL und der API-Key werden auch per .env zur Laufzeit mitgegeben. Sinn des Dashboards ist es, in einer kompalteren Übersicht als Litellm die wichtigsten Bestandteile von Litellm zu zeigen, ohne dem User direkten Zugriff auf das Litellm UI geben zu müssen. Folgende Funktionen sollen in einer ersten Version enthalten sein:
1. Alle KPIs: Alle KPIs, die Litellm erfasst und im eigenen Dasjboard darstellt,, sollen auch dargestellt werden. Wähle dafür sinnvolle Darstellungen im Dashboard. Wenn Usage selber zu viel wird, kannst du daraus auch eine komplette Seite machen.
2. Spending: Seine Ausgaben sieht der User ja auch schon im ganz normalen Dashboard. Dann soll es aber auch noch eine Extra Seite Soending geben, auf der er seine Budget sehen kann. DIe kann der User dann ändern und er kann entscheiden, auf welchen Gruppen/Usern oder Modellen die einzelen Budgets sitzen sollen.
3. Auf der Seite Guardrails soll der User die Guardrails sehen, die in der Instanz existieren. Er soll *keine* Guardrails selber anlegen können. Reine Verwaltung der bestehenden. Er kann Guradrails zuweisen und rausnehmen aber kein klassisches CRUD.
4. Er kann auch eine Seite Modelle sehen. Auf der Seite kann der User eine Übersicht aller angeschlossenen Modelle mit den damit verbundene Kosten sehen.
 
# Technolgie
Nutze für das Frontend React+Typescript.
Für das Backend nutzt du vorwiegend Express.js and Typescript. Lege eine sinnvolle Ordnerstruktur an. Bspw. ./middlewares für alle middleware Dateien und auch eine Referezenz im Dateinamen z.B. multer.middleware.ts.  
### Frontend UI-Bibliothek
Animate UI als Basis für interaktive Bausteine wie Dialoge, Tabs, Menüs und Accordions. Weil es auf Radix, Base UI und React Aria aufbaut, ist die Barrierefreiheit gut.
Vengeance UI für die auffälligen Teile wie Hero-Bereich, Navbar, Bento-Grids und Hover-Effekte.

# Branding
Die App soll vollständig whitelabel-fähig sein. Ich will in einer seperaten Config Datei alle Logo und Farben einstellen können. Im Standart kannst du den Firmennamen "Wish2Dev" und das begefügte Logo verwenden. Zur Laufzeit sollen all diese Einstellungen aber veränderbar sein. Das hier soll für den Start die Hauptfarbe sein: #43c6ff.

# Bauen und Betreiben
Der Betrieb soll später als Teil eines Docker Compose Stacks erfolgen. Die App muss also in einem Docker Image laufen und auch ein paar Anweisungen zum Einbinden in einen bestehenden Stack sollen vorhanden sein. 