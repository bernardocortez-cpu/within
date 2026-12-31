import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SettingsNavigation } from '@/components/settings-ui';
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL } from '@/constants/legal';
import { appTheme as theme, useAppTheme, useAppThemeStyles } from '@/theme/app-theme';
import { ScribbleScrollView } from '@/components/scribble-scroll';
import { strings } from '@/i18n';

const s = strings({
  pt: {
    back: 'Voltar ao perfil',
    title: 'Privacidade e dados',
    description: 'Que informação a Within usa, para quê e como a controlas.',
    whoTitle: 'Quem somos',
    who: 'A Within é uma app gratuita e sem publicidade, desenvolvida por Bernardo Cortez. A responsável pelos teus dados é Patricia Cortez. A app não vende os teus dados nem te segue noutras apps. A Within destina-se a maiores de 16 anos.',
    accountTitle: 'Conta',
    account: 'Guardamos o teu email e, se os adicionares, o nome e a foto de perfil. A foto é privada. Podes entrar com a Apple ou a Google, que tratam desse início de sessão.',
    activityTitle: 'Atividade, treino e nutrição',
    activity: 'Treinos, atividades com os seus percursos, refeições, água, peso, metas e os dados do teu perfil de nutrição (idade, altura, sexo para o cálculo da energia e nível de atividade) ficam associados à tua conta, para os veres quando quiseres. São usados só para a app funcionar e te mostrar o teu progresso.',
    cameraTitle: 'Câmara e localização',
    camera: 'A câmara é usada para ler códigos de barras de alimentos. A localização é pedida para as funcionalidades de atividade e, em segundo plano, só durante uma gravação que iniciaste. Podes retirar estas permissões nas definições do telemóvel.',
    healthTitle: 'App Saúde',
    cycleTitle: "Ciclo menstrual (opcional)",
    cycle: "Só existe se o ativares e aceitares. Guarda as datas, o fluxo, os sintomas, o humor, as relações e a atividade sexual, o desejo, o corrimento, os testes de ovulação e de gravidez, a pílula e outros dados que registares no telemóvel e na tua conta (servidor na UE), e, se quiseres, lê a menstruação da app Saúde sem escrever nada. Podes apagar todos estes dados nas definições do ciclo. As previsões são estimativas: não servem como contraceção nem como diagnóstico. Os lembretes são notificações criadas no próprio telemóvel. A partilha com o parceiro é opcional: só quem receber o teu código de utilização única vê o que escolheres (datas e fases e, se ligares, período fértil, sintomas e humor, pílula e relações). Vocês os dois veem o nome um do outro, e qualquer um pode terminar quando quiser.",
    health: 'Se ligares a app Saúde, a Within só lê o teu sono e respetivas fases, frequência cardíaca e variabilidade, respiração, oxigénio, temperatura do pulso durante o sono, passos, calorias ativas, minutos de exercício e treinos, para calcular o Sono, a Recuperação, o Esforço, o Stress e a Energia. Não escreve nada na app Saúde nem faz diagnósticos. Os valores diários, os de cada meia hora e os treinos ficam associados à tua conta. Só são lidos com a tua autorização, que podes retirar a qualquer momento.',
    foodsTitle: 'Base de dados de alimentos',
    foods: 'A Within tem a sua própria base de dados de alimentos para os 27 países da União Europeia, criada por nós com tabelas públicas e valores próprios. A lista do teu país segue a região definida no telemóvel, não a tua localização, e vem dentro da app: procurar nela não envia dados.',
    othersTitle: 'Quem mais recebe dados',
    others: 'A Supabase guarda a conta e os dados na União Europeia (Irlanda). Entre a app e a Supabase passam pelo nosso servidor, alojado pela DigitalOcean nos Países Baixos, que não fica com nenhuma cópia. A Open Food Facts recebe o que pesquisas nos alimentos ou o código de barras. O OpenFreeMap recebe a zona do mapa que vês. A Resend recebe o teu email para enviar os emails da conta.',
    diagnosticsTitle: 'Diagnósticos',
    diagnostics: 'Para corrigir falhas, a app envia dados técnicos ligados à tua conta: erros e versões da app e do sistema. Nunca incluem fotografias, localizações nem valores de saúde, e são apagados ao fim de 30 dias.',
    rightsTitle: 'Os teus direitos',
    rights: 'Podes aceder, corrigir, levar contigo e eliminar os teus dados, retirar o consentimento e apresentar reclamação à CNPD. Os dados são guardados enquanto a conta existir.',
    deletionTitle: 'Eliminação',
    deletion: 'Em Perfil, escolhe “Eliminar conta e dados”. A conta, os dados associados e os registos locais são apagados. Os dados eliminados podem permanecer nas cópias de segurança da base de dados durante um máximo de 7 dias. Cópias exportadas para Fotografias e dados que a lei obrigue a manter não são apagados por esta ação.',
    contact: (email: string) => `Para qualquer questão sobre os teus dados, escreve para ${email}.`,
    full: 'Política de privacidade completa',
  },
  en: {
    back: 'Back to profile',
    title: 'Privacy and data',
    description: 'What information Within uses, why, and how you control it.',
    whoTitle: 'Who we are',
    who: 'Within is a free app with no advertising, developed by Bernardo Cortez. Patricia Cortez is responsible for your data. The app does not sell your data or track you across other apps. Within is for people aged 16 and over.',
    accountTitle: 'Account',
    account: 'We keep your email and, if you add them, your name and profile photo. The photo is private. You can sign in with Apple or Google, which handle that sign-in.',
    activityTitle: 'Activity, training and nutrition',
    activity: 'Workouts, activities and their routes, meals, water, weight, goals and your nutrition profile (age, height, sex for the energy formula and activity level) are linked to your account so you can see them whenever you like. They are used only to run the app and show you your progress.',
    cameraTitle: 'Camera and location',
    camera: 'The camera is used to scan food barcodes. Location is requested for activity features and, in the background, only during a recording you have started. You can withdraw these permissions in your phone’s settings.',
    healthTitle: 'Apple Health',
    cycleTitle: "Menstrual cycle (optional)",
    cycle: "It only exists if you turn it on and accept. It keeps the dates, flow, symptoms, mood, sex and sexual activity, desire, discharge, ovulation and pregnancy tests, the pill and anything else you record on your phone and in your account (server in the EU) and, if you want, reads periods from Apple Health without writing anything. You can delete all of this data in the cycle settings. Predictions are estimates: they are not contraception or a diagnosis. Reminders are notifications created on your phone. Partner sharing is optional: only the person who receives your single-use code sees what you choose (dates and phases and, if you turn them on, fertile window, symptoms and mood, pill and sex). You both see each other’s name, and either of you can end it at any time.",
    health: 'If you connect Apple Health, Within only reads your sleep and sleep stages, heart rate and variability, breathing, oxygen, wrist temperature during sleep, steps, active calories, exercise minutes and workouts, to work out Sleep, Recovery, Strain, Stress and Energy. It writes nothing to Apple Health and makes no diagnosis. Daily values, half-hourly values and workouts are linked to your account. They are only read with your permission, which you can withdraw at any time.',
    foodsTitle: 'Food database',
    foods: 'Within has its own food database for all 27 European Union countries, built by us from public tables and our own values. Your country’s list follows the region set on your phone, not your location, and ships inside the app: searching it sends no data.',
    othersTitle: 'Who else receives data',
    others: 'Supabase stores your account and data in the European Union (Ireland). Between the app and Supabase they pass through our server, hosted by DigitalOcean in the Netherlands, which keeps no copy. Open Food Facts receives your food searches or the barcode. OpenFreeMap receives the map area you view. Resend receives your email address to send the account emails.',
    diagnosticsTitle: 'Diagnostics',
    diagnostics: 'To fix problems, the app sends technical data linked to your account: errors and the app and system versions. It never includes photos, locations or health values, and is deleted after 30 days.',
    rightsTitle: 'Your rights',
    rights: 'You can access, correct, take with you and delete your data, withdraw your consent and complain to your data protection authority (in Portugal, the CNPD). Data is kept while your account exists.',
    deletionTitle: 'Deletion',
    deletion: 'In Profile, choose “Delete account and data”. The account, associated data and local records are deleted. Deleted data may remain in database backups for up to 7 days. Copies exported to Photos and data the law requires us to keep are not deleted by this action.',
    contact: (email: string) => `For any question about your data, write to ${email}.`,
    full: 'Full privacy policy',
  },
  es: {
    back: 'Volver al perfil',
    title: 'Privacidad y datos',
    description: 'Qué información usa Within, para qué y cómo la controlas.',
    whoTitle: 'Quiénes somos',
    who: 'Within es una app gratuita y sin publicidad, desarrollada por Bernardo Cortez. La responsable de tus datos es Patricia Cortez. La app no vende tus datos ni te rastrea en otras apps. Within está destinada a mayores de 16 años.',
    accountTitle: 'Cuenta',
    account: 'Guardamos tu email y, si los añades, tu nombre y tu foto de perfil. La foto es privada. Puedes entrar con Apple o Google, que gestionan ese inicio de sesión.',
    activityTitle: 'Actividad, entrenamiento y nutrición',
    activity: 'Los entrenamientos, las actividades con sus recorridos, las comidas, el agua, el peso, las metas y tu perfil de nutrición (edad, altura, sexo para el cálculo de la energía y nivel de actividad) quedan asociados a tu cuenta para que los veas cuando quieras. Solo se usan para que la app funcione y te muestre tu progreso.',
    cameraTitle: 'Cámara y ubicación',
    camera: 'La cámara se usa para leer códigos de barras de alimentos. La ubicación se pide para las funciones de actividad y, en segundo plano, solo durante una grabación que hayas iniciado. Puedes retirar estos permisos en los ajustes del teléfono.',
    healthTitle: 'App Salud',
    cycleTitle: "Ciclo menstrual (opcional)",
    cycle: "Solo existe si lo activas y aceptas. Guarda las fechas, el flujo, los síntomas, el estado de ánimo, las relaciones y la actividad sexual, el deseo, el flujo vaginal, los tests de ovulación y embarazo, la píldora y lo demás que registres en el móvil y en tu cuenta (servidor en la UE) y, si quieres, lee la menstruación de la app Salud sin escribir nada. Puedes borrar todos estos datos en los ajustes del ciclo. Las previsiones son estimaciones: no sirven como anticonceptivo ni como diagnóstico. Los recordatorios son notificaciones creadas en el propio móvil. Compartir con tu pareja es opcional: solo quien reciba tu código de un solo uso ve lo que elijas (fechas y fases y, si los activas, días fértiles, síntomas y ánimo, píldora y relaciones). Los dos veis el nombre del otro y cualquiera puede terminar cuando quiera.",
    health: 'Si conectas la app Salud, Within solo lee tu sueño y sus fases, la frecuencia cardíaca y su variabilidad, la respiración, el oxígeno, la temperatura de la muñeca durante el sueño, los pasos, las calorías activas, los minutos de ejercicio y los entrenamientos, para calcular el Sueño, la Recuperación, el Esfuerzo, el Estrés y la Energía. No escribe nada en la app Salud ni hace diagnósticos. Los valores diarios, los de cada media hora y los entrenamientos quedan asociados a tu cuenta. Solo se leen con tu permiso, que puedes retirar en cualquier momento.',
    foodsTitle: 'Base de datos de alimentos',
    foods: 'Within tiene su propia base de datos de alimentos para los 27 países de la Unión Europea, creada por nosotros con tablas públicas y valores propios. La lista de tu país sigue la región configurada en el teléfono, no tu ubicación, y viene dentro de la app: buscar en ella no envía datos.',
    othersTitle: 'Quién más recibe datos',
    others: 'Supabase guarda la cuenta y los datos en la Unión Europea (Irlanda). Entre la app y Supabase pasan por nuestro servidor, alojado por DigitalOcean en los Países Bajos, que no guarda ninguna copia. Open Food Facts recibe tus búsquedas de alimentos o el código de barras. OpenFreeMap recibe la zona del mapa que ves. Resend recibe tu email para enviar los correos de la cuenta.',
    diagnosticsTitle: 'Diagnósticos',
    diagnostics: 'Para corregir fallos, la app envía datos técnicos vinculados a tu cuenta: errores y versiones de la app y del sistema. Nunca incluyen fotos, ubicaciones ni valores de salud, y se borran a los 30 días.',
    rightsTitle: 'Tus derechos',
    rights: 'Puedes acceder a tus datos, corregirlos, llevártelos y eliminarlos, retirar el consentimiento y reclamar ante tu autoridad de protección de datos (en Portugal, la CNPD). Los datos se conservan mientras exista la cuenta.',
    deletionTitle: 'Eliminación',
    deletion: 'En Perfil, elige “Eliminar cuenta y datos”. La cuenta, los datos asociados y los registros locales se eliminan. Los datos eliminados pueden permanecer en las copias de seguridad de la base de datos durante un máximo de 7 días. Las copias exportadas a Fotos y los datos que la ley obligue a conservar no se eliminan con esta acción.',
    contact: (email: string) => `Para cualquier cuestión sobre tus datos, escribe a ${email}.`,
    full: 'Política de privacidad completa',
  },
  fr: {
    back: 'Retour au profil',
    title: 'Confidentialité et données',
    description: 'Quelles informations Within utilise, pourquoi et comment tu les contrôles.',
    whoTitle: 'Qui sommes-nous',
    who: 'Within est une app gratuite et sans publicité, développée par Bernardo Cortez. La responsable de tes données est Patricia Cortez. L’app ne vend pas tes données et ne te suit pas dans d’autres apps. Within est destinée aux personnes de 16 ans et plus.',
    accountTitle: 'Compte',
    account: 'Nous conservons ton e-mail et, si tu les ajoutes, ton nom et ta photo de profil. La photo est privée. Tu peux te connecter avec Apple ou Google, qui gèrent cette connexion.',
    activityTitle: 'Activité, entraînement et nutrition',
    activity: 'Les entraînements, les activités et leurs parcours, les repas, l’eau, le poids, les objectifs et ton profil nutritionnel (âge, taille, sexe pour le calcul de l’énergie et niveau d’activité) sont associés à ton compte pour que tu les consultes quand tu veux. Ils servent uniquement à faire fonctionner l’app et à te montrer tes progrès.',
    cameraTitle: 'Appareil photo et localisation',
    camera: 'L’appareil photo sert à lire les codes-barres des aliments. La localisation est demandée pour les fonctions d’activité et, en arrière-plan, uniquement pendant un enregistrement que tu as démarré. Tu peux retirer ces autorisations dans les réglages du téléphone.',
    healthTitle: 'App Santé',
    cycleTitle: "Cycle menstruel (facultatif)",
    cycle: "Il n’existe que si tu l’actives et l’acceptes. Il conserve les dates, le flux, les symptômes, l’humeur, les rapports et l’activité sexuelle, le désir, les pertes, les tests d’ovulation et de grossesse, la pilule et tout ce que tu saisis sur ton téléphone et dans ton compte (serveur dans l’UE) et, si tu veux, lit les règles dans l’app Santé sans rien y écrire. Tu peux supprimer toutes ces données dans les réglages du cycle. Les prévisions sont des estimations : ni contraception ni diagnostic. Les rappels sont des notifications créées sur ton téléphone. Le partage avec ton partenaire est facultatif : seule la personne qui reçoit ton code à usage unique voit ce que tu choisis (dates et phases et, si tu les actives, période fertile, symptômes et humeur, pilule et rapports). Vous voyez chacun le nom de l’autre, et chacun peut arrêter quand il veut.",
    health: 'Si tu connectes l’app Santé, Within lit uniquement ton sommeil et ses phases, ta fréquence cardiaque et sa variabilité, ta respiration, ton oxygène, la température de ton poignet pendant le sommeil, tes pas, tes calories actives, tes minutes d’exercice et tes séances, pour calculer le Sommeil, la Récupération, l’Effort, le Stress et l’Énergie. Elle n’écrit rien dans l’app Santé et ne pose aucun diagnostic. Les valeurs quotidiennes, celles de chaque demi-heure et les séances sont associées à ton compte. Elles ne sont lues qu’avec ton autorisation, que tu peux retirer à tout moment.',
    foodsTitle: 'Base de données des aliments',
    foods: 'Within a sa propre base de données d’aliments pour les 27 pays de l’Union européenne, créée par nous à partir de tables publiques et de nos propres valeurs. La liste de ton pays suit la région réglée sur le téléphone, pas ta position, et se trouve dans l’app : y chercher n’envoie aucune donnée.',
    othersTitle: 'Qui d’autre reçoit des données',
    others: 'Supabase héberge le compte et les données dans l’Union européenne (Irlande). Entre l’app et Supabase, ils passent par notre serveur, hébergé par DigitalOcean aux Pays-Bas, qui n’en garde aucune copie. Open Food Facts reçoit tes recherches d’aliments ou le code-barres. OpenFreeMap reçoit la zone de carte que tu consultes. Resend reçoit ton adresse e-mail pour envoyer les e-mails du compte.',
    diagnosticsTitle: 'Diagnostics',
    diagnostics: 'Pour corriger les problèmes, l’app envoie des données techniques liées à ton compte : erreurs et versions de l’app et du système. Elles ne contiennent jamais de photos, de positions ni de valeurs de santé, et sont supprimées après 30 jours.',
    rightsTitle: 'Tes droits',
    rights: 'Tu peux consulter, corriger, emporter et supprimer tes données, retirer ton consentement et saisir ton autorité de protection des données (au Portugal, la CNPD). Les données sont conservées tant que le compte existe.',
    deletionTitle: 'Suppression',
    deletion: 'Dans Profil, choisis « Supprimer le compte et les données ». Le compte, les données associées et les enregistrements locaux sont supprimés. Les données supprimées peuvent rester dans les sauvegardes de la base de données pendant 7 jours au maximum. Les copies exportées vers Photos et les données que la loi oblige à conserver ne sont pas supprimées par cette action.',
    contact: (email: string) => `Pour toute question sur tes données, écris à ${email}.`,
    full: 'Politique de confidentialité complète',
  },
  de: {
    back: 'Zurück zum Profil',
    title: 'Datenschutz und Daten',
    description: 'Welche Informationen Within nutzt, wozu und wie du sie kontrollierst.',
    whoTitle: 'Wer wir sind',
    who: 'Within ist eine kostenlose App ohne Werbung, entwickelt von Bernardo Cortez. Verantwortlich für deine Daten ist Patricia Cortez. Die App verkauft deine Daten nicht und verfolgt dich nicht in anderen Apps. Within ist für Personen ab 16 Jahren.',
    accountTitle: 'Konto',
    account: 'Wir speichern deine E-Mail und, falls du sie hinzufügst, deinen Namen und dein Profilfoto. Das Foto ist privat. Du kannst dich mit Apple oder Google anmelden, die diese Anmeldung abwickeln.',
    activityTitle: 'Aktivität, Training und Ernährung',
    activity: 'Trainings, Aktivitäten mit ihren Strecken, Mahlzeiten, Wasser, Gewicht, Ziele und dein Ernährungsprofil (Alter, Größe, Geschlecht für die Energieberechnung und Aktivitätsniveau) werden mit deinem Konto verknüpft, damit du sie jederzeit sehen kannst. Sie dienen nur dazu, die App zu betreiben und dir deinen Fortschritt zu zeigen.',
    cameraTitle: 'Kamera und Standort',
    camera: 'Die Kamera wird zum Scannen von Lebensmittel-Barcodes verwendet. Der Standort wird für die Aktivitätsfunktionen angefragt und im Hintergrund nur während einer von dir gestarteten Aufzeichnung. Du kannst diese Berechtigungen in den Einstellungen deines Telefons widerrufen.',
    healthTitle: 'Health-App',
    cycleTitle: "Menstruationszyklus (optional)",
    cycle: "Er ist nur da, wenn du ihn aktivierst und zustimmst. Er speichert Daten, Stärke, Symptome, Stimmung, Sex und sexuelle Aktivität, Lust, Ausfluss, Ovulations- und Schwangerschaftstests, die Pille und alles Weitere, was du einträgst, auf dem Handy und in deinem Konto (Server in der EU) und liest auf Wunsch die Periode aus Health, ohne etwas zu schreiben. Alle diese Daten kannst du in den Zykluseinstellungen löschen. Vorhersagen sind Schätzungen: keine Verhütung und keine Diagnose. Erinnerungen sind Mitteilungen, die auf deinem Handy entstehen. Das Teilen mit Partner ist freiwillig: Nur wer deinen Einmalcode erhält, sieht, was du auswählst (Daten und Phasen und, wenn du sie aktivierst, fruchtbare Tage, Symptome und Stimmung, Pille und Sex). Ihr seht beide den Namen des anderen, und jede Seite kann es jederzeit beenden.",
    health: 'Wenn du die Health-App verbindest, liest Within nur deinen Schlaf und die Schlafphasen, Herzfrequenz und Variabilität, Atmung, Sauerstoff, Handgelenktemperatur im Schlaf, Schritte, aktive Kalorien, Trainingsminuten und Trainings, um Schlaf, Erholung, Belastung, Stress und Energie zu berechnen. Die App schreibt nichts in die Health-App und stellt keine Diagnosen. Die Tageswerte, die Halbstundenwerte und die Trainings werden mit deinem Konto verknüpft. Sie werden nur mit deiner Erlaubnis gelesen, die du jederzeit entziehen kannst.',
    foodsTitle: 'Lebensmitteldatenbank',
    foods: 'Within hat eine eigene Lebensmitteldatenbank für alle 27 Länder der Europäischen Union, von uns aus öffentlichen Tabellen und eigenen Werten erstellt. Die Liste deines Landes richtet sich nach der auf dem Telefon eingestellten Region, nicht nach deinem Standort, und ist in der App enthalten: Die Suche darin sendet keine Daten.',
    othersTitle: 'Wer sonst Daten erhält',
    others: 'Supabase speichert Konto und Daten in der Europäischen Union (Irland). Zwischen App und Supabase laufen sie über unseren Server, den DigitalOcean in den Niederlanden hostet und der keine Kopie behält. Open Food Facts erhält deine Lebensmittelsuchen oder den Barcode. OpenFreeMap erhält den Kartenausschnitt, den du ansiehst. Resend erhält deine E-Mail-Adresse, um die E-Mails zu deinem Konto zu versenden.',
    diagnosticsTitle: 'Diagnosedaten',
    diagnostics: 'Zur Fehlerbehebung sendet die App technische Daten, die mit deinem Konto verknüpft sind: Fehler sowie App- und Systemversion. Sie enthalten nie Fotos, Standorte oder Gesundheitswerte und werden nach 30 Tagen gelöscht.',
    rightsTitle: 'Deine Rechte',
    rights: 'Du kannst deine Daten einsehen, berichtigen, mitnehmen und löschen, deine Einwilligung widerrufen und dich bei deiner Datenschutzbehörde beschweren (in Portugal die CNPD). Die Daten werden gespeichert, solange das Konto besteht.',
    deletionTitle: 'Löschung',
    deletion: 'Wähle im Profil „Konto und Daten löschen“. Das Konto, die zugehörigen Daten und die lokalen Einträge werden gelöscht. Gelöschte Daten können bis zu 7 Tage lang in den Sicherungskopien der Datenbank verbleiben. Nach Fotos exportierte Kopien und gesetzlich aufzubewahrende Daten werden durch diese Aktion nicht gelöscht.',
    contact: (email: string) => `Bei Fragen zu deinen Daten schreibe an ${email}.`,
    full: 'Vollständige Datenschutzerklärung',
  },
  it: {
    back: 'Torna al profilo',
    title: 'Privacy e dati',
    description: 'Quali informazioni usa Within, per cosa e come le controlli.',
    whoTitle: 'Chi siamo',
    who: 'Within è un’app gratuita e senza pubblicità, sviluppata da Bernardo Cortez. La titolare dei tuoi dati è Patricia Cortez. L’app non vende i tuoi dati e non ti traccia in altre app. Within è destinata a chi ha almeno 16 anni.',
    accountTitle: 'Account',
    account: 'Conserviamo la tua email e, se li aggiungi, il nome e la foto del profilo. La foto è privata. Puoi accedere con Apple o Google, che gestiscono l’accesso.',
    activityTitle: 'Attività, allenamento e nutrizione',
    activity: 'Allenamenti, attività con i percorsi, pasti, acqua, peso, obiettivi e il tuo profilo nutrizionale (età, altezza, sesso per il calcolo dell’energia e livello di attività) sono associati al tuo account, per vederli quando vuoi. Servono solo a far funzionare l’app e a mostrarti i tuoi progressi.',
    cameraTitle: 'Fotocamera e posizione',
    camera: 'La fotocamera è usata per leggere i codici a barre degli alimenti. La posizione è richiesta per le funzioni di attività e, in background, solo durante una registrazione che hai avviato. Puoi revocare queste autorizzazioni nelle impostazioni del telefono.',
    healthTitle: 'App Salute',
    cycleTitle: "Ciclo mestruale (facoltativo)",
    cycle: "Esiste solo se lo attivi e accetti. Conserva date, flusso, sintomi, umore, rapporti e attività sessuale, desiderio, perdite, test di ovulazione e di gravidanza, pillola e tutto ciò che registri sul telefono e nel tuo account (server nell’UE) e, se vuoi, legge le mestruazioni dall’app Salute senza scrivere nulla. Puoi eliminare tutti questi dati nelle impostazioni del ciclo. Le previsioni sono stime: non valgono come contraccezione né come diagnosi. I promemoria sono notifiche create sul telefono. La condivisione con il partner è facoltativa: solo chi riceve il tuo codice monouso vede ciò che scegli (date e fasi e, se li attivi, finestra fertile, sintomi e umore, pillola e rapporti). Vedete entrambi il nome dell’altro e ognuno può interrompere quando vuole.",
    health: 'Se colleghi l’app Salute, Within legge solo il sonno e le sue fasi, la frequenza cardiaca e la variabilità, la respirazione, l’ossigeno, la temperatura del polso durante il sonno, i passi, le calorie attive, i minuti di esercizio e gli allenamenti, per calcolare Sonno, Recupero, Sforzo, Stress ed Energia. Non scrive nulla nell’app Salute e non fa diagnosi. I valori giornalieri, quelli di ogni mezz’ora e gli allenamenti sono associati al tuo account. Vengono letti solo con il tuo permesso, che puoi revocare in qualsiasi momento.',
    foodsTitle: 'Database degli alimenti',
    foods: 'Within ha un proprio database di alimenti per tutti i 27 Paesi dell’Unione europea, creato da noi con tabelle pubbliche e valori propri. L’elenco del tuo Paese segue la regione impostata sul telefono, non la tua posizione, ed è dentro l’app: cercarvi non invia dati.',
    othersTitle: 'Chi altro riceve dati',
    others: 'Supabase conserva account e dati nell’Unione europea (Irlanda). Tra l’app e Supabase passano dal nostro server, ospitato da DigitalOcean nei Paesi Bassi, che non ne conserva alcuna copia. Open Food Facts riceve le ricerche di alimenti o il codice a barre. OpenFreeMap riceve l’area della mappa che guardi. Resend riceve il tuo indirizzo email per inviare le email dell’account.',
    diagnosticsTitle: 'Diagnostica',
    diagnostics: 'Per correggere i problemi, l’app invia dati tecnici collegati al tuo account: errori e versioni dell’app e del sistema. Non includono mai foto, posizioni o valori di salute e vengono cancellati dopo 30 giorni.',
    rightsTitle: 'I tuoi diritti',
    rights: 'Puoi accedere ai tuoi dati, correggerli, portarli con te ed eliminarli, revocare il consenso e presentare reclamo all’autorità per la protezione dei dati (in Portogallo, la CNPD). I dati sono conservati finché esiste l’account.',
    deletionTitle: 'Eliminazione',
    deletion: 'In Profilo, scegli “Elimina account e dati”. L’account, i dati associati e le registrazioni locali vengono eliminati. I dati eliminati possono restare nelle copie di backup del database per un massimo di 7 giorni. Le copie esportate in Foto e i dati che la legge impone di conservare non vengono eliminati con questa azione.',
    contact: (email: string) => `Per qualsiasi domanda sui tuoi dati, scrivi a ${email}.`,
    full: 'Informativa sulla privacy completa',
  },
});

function PrivacySection({ title, children, last = false }: { title: string; children: string; last?: boolean }) {
  const styles = useAppThemeStyles(baseStyles);
  return <View style={[styles.section, !last && styles.divider]}>
    <Text style={styles.sectionTitle}>{title}</Text>
    <Text style={styles.copy}>{children}</Text>
  </View>;
}

export default function PrivacyRoute() {
  const theme = useAppTheme();
  const styles = useAppThemeStyles(baseStyles);
  return <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
    <StatusBar style={theme.statusBar} />
    <SettingsNavigation label={s.back} />
    <ScribbleScrollView contentContainerStyle={styles.content}>
      <View style={styles.intro}>
        <Text accessibilityRole="header" style={styles.title}>{s.title}</Text>
        <Text style={styles.description}>{s.description}</Text>
      </View>

      <View style={styles.sections}>
        <PrivacySection title={s.whoTitle}>{s.who}</PrivacySection>
        <PrivacySection title={s.accountTitle}>{s.account}</PrivacySection>
        <PrivacySection title={s.activityTitle}>{s.activity}</PrivacySection>
        <PrivacySection title={s.cameraTitle}>{s.camera}</PrivacySection>
        <PrivacySection title={s.healthTitle}>{s.health}</PrivacySection>
          <PrivacySection title={s.cycleTitle}>{s.cycle}</PrivacySection>
        <PrivacySection title={s.foodsTitle}>{s.foods}</PrivacySection>
        <PrivacySection title={s.othersTitle}>{s.others}</PrivacySection>
        <PrivacySection title={s.diagnosticsTitle}>{s.diagnostics}</PrivacySection>
        <PrivacySection title={s.rightsTitle}>{s.rights}</PrivacySection>
        <PrivacySection title={s.deletionTitle} last>{s.deletion}</PrivacySection>
      </View>

      <View style={styles.note}>
        <Ionicons name="information-circle-outline" size={18} color={theme.secondaryText} />
        <Text style={styles.noteText}>{s.contact(SUPPORT_EMAIL)}</Text>
      </View>
      <Pressable accessibilityRole="link" onPress={() => { void Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined); }} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
        <Ionicons name="document-text-outline" size={18} color={theme.text} />
        <Text style={styles.policyText}>{s.full}</Text>
      </Pressable>
    </ScribbleScrollView>
  </SafeAreaView>;
}

const baseStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  content: { paddingHorizontal: 24, paddingTop: 22, paddingBottom: 40, gap: 23, width: '100%', maxWidth: 640, alignSelf: 'center' },
  intro: { gap: 8 },
  title: { color: theme.text, fontSize: 32, lineHeight: 38, fontWeight: '600', letterSpacing: -1.15 },
  description: { color: theme.secondaryText, fontSize: 15, lineHeight: 22 },
  sections: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.subtleBorder },
  section: { paddingVertical: 18, gap: 7 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.subtleBorder },
  sectionTitle: { color: theme.text, fontSize: 16, lineHeight: 21, fontWeight: '600', letterSpacing: -0.2 },
  copy: { color: theme.secondaryText, fontSize: 14, lineHeight: 22 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.subtleBorder },
  noteText: { flex: 1, color: theme.secondaryText, fontSize: 13, lineHeight: 20 },
  action: { minHeight: 54, borderRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  pressed: { opacity: 0.55 },
  policyText: { color: theme.text, fontSize: 14, fontWeight: '600' },
});
