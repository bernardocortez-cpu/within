import { language } from '@/i18n';

// Muscle and equipment values are stored in Portuguese and compared by the filters: only what is shown is translated.
// Order: en, es, fr, de, it.
type Row = [string, string, string, string, string];

const MUSCLES: Record<string, Row> = {
  Abdutores: ['Abductors', 'Abductores', 'Abducteurs', 'Abduktoren', 'Abduttori'],
  Adutores: ['Adductors', 'Aductores', 'Adducteurs', 'Adduktoren', 'Adduttori'],
  Antebraços: ['Forearms', 'Antebrazos', 'Avant-bras', 'Unterarme', 'Avambracci'],
  'Bíceps': ['Biceps', 'Bíceps', 'Biceps', 'Bizeps', 'Bicipiti'],
  'Braços': ['Arms', 'Brazos', 'Bras', 'Arme', 'Braccia'],
  Core: ['Core', 'Core', 'Abdos', 'Rumpf', 'Core'],
  'Corpo inteiro': ['Full body', 'Cuerpo completo', 'Corps entier', 'Ganzkörper', 'Tutto il corpo'],
  Costas: ['Back', 'Espalda', 'Dos', 'Rücken', 'Schiena'],
  'Flexores da anca': ['Hip flexors', 'Flexores de cadera', 'Fléchisseurs de hanche', 'Hüftbeuger', 'Flessori dell’anca'],
  'Gémeos': ['Calves', 'Gemelos', 'Mollets', 'Waden', 'Polpacci'],
  'Glúteos': ['Glutes', 'Glúteos', 'Fessiers', 'Gesäß', 'Glutei'],
  Lombar: ['Lower back', 'Lumbares', 'Lombaires', 'Unterer Rücken', 'Lombari'],
  Ombros: ['Shoulders', 'Hombros', 'Épaules', 'Schultern', 'Spalle'],
  Outro: ['Other', 'Otro', 'Autre', 'Andere', 'Altro'],
  Peito: ['Chest', 'Pecho', 'Pectoraux', 'Brust', 'Petto'],
  Pernas: ['Legs', 'Piernas', 'Jambes', 'Beine', 'Gambe'],
  Posteriores: ['Hamstrings', 'Isquiotibiales', 'Ischio-jambiers', 'Beinbeuger', 'Femorali'],
  'Quadríceps': ['Quads', 'Cuádriceps', 'Quadriceps', 'Quadrizeps', 'Quadricipiti'],
  'Trapézio': ['Traps', 'Trapecio', 'Trapèzes', 'Trapez', 'Trapezio'],
  'Tríceps': ['Triceps', 'Tríceps', 'Triceps', 'Trizeps', 'Tricipiti'],
};

const EQUIPMENT: Record<string, Row> = {
  Argolas: ['Rings', 'Anillas', 'Anneaux', 'Ringe', 'Anelli'],
  'Banco de glúteos e posteriores': ['Glute-ham developer', 'Banco GHD', 'Banc GHD', 'GHD-Bank', 'Panca GHD'],
  'Banco reto': ['Flat bench', 'Banco plano', 'Banc plat', 'Flachbank', 'Panca piana'],
  Barra: ['Barbell', 'Barra', 'Barre', 'Langhantel', 'Bilanciere'],
  'Barra de elevações': ['Pull-up bar', 'Barra de dominadas', 'Barre de traction', 'Klimmzugstange', 'Sbarra per trazioni'],
  'Barra EZ': ['EZ bar', 'Barra Z', 'Barre EZ', 'SZ-Stange', 'Bilanciere EZ'],
  'Barra hexagonal': ['Trap bar', 'Barra hexagonal', 'Barre hexagonale', 'Trap Bar', 'Trap bar'],
  Bicicleta: ['Bicycle', 'Bicicleta', 'Vélo', 'Fahrrad', 'Bicicletta'],
  'Bicicleta de resistência ao ar': ['Air bike', 'Bicicleta de aire', 'Vélo à air', 'Air-Bike', 'Air bike'],
  'Bicicleta estática': ['Stationary bike', 'Bicicleta estática', 'Vélo d’appartement', 'Ergometer', 'Cyclette'],
  'Bola BOSU': ['BOSU ball', 'Bosu', 'Bosu', 'BOSU-Ball', 'Bosu'],
  'Bola de impacto': ['Slam ball', 'Slam ball', 'Slam ball', 'Slamball', 'Slam ball'],
  'Bola de parede': ['Wall ball', 'Wall ball', 'Wall ball', 'Wallball', 'Wall ball'],
  'Bola medicinal': ['Medicine ball', 'Balón medicinal', 'Médecine-ball', 'Medizinball', 'Palla medica'],
  'Bola suíça': ['Stability ball', 'Fitball', 'Swiss ball', 'Gymnastikball', 'Fitball'],
  Cabos: ['Cables', 'Poleas', 'Poulies', 'Kabelzug', 'Cavi'],
  'Caixa pliométrica': ['Plyo box', 'Cajón pliométrico', 'Box pliométrique', 'Sprungbox', 'Box pliometrico'],
  'Corda de escalada': ['Climbing rope', 'Cuerda de trepa', 'Corde à grimper', 'Kletterseil', 'Fune da arrampicata'],
  'Corda de saltar': ['Jump rope', 'Comba', 'Corde à sauter', 'Springseil', 'Corda per saltare'],
  'Corda naval': ['Battle rope', 'Cuerda de batida', 'Corde ondulatoire', 'Battle Rope', 'Battle rope'],
  Discos: ['Plates', 'Discos', 'Disques', 'Hantelscheiben', 'Dischi'],
  'Elástico': ['Band', 'Goma elástica', 'Élastique', 'Widerstandsband', 'Elastico'],
  'Elástico de resistência': ['Resistance band', 'Banda de resistencia', 'Bande de résistance', 'Widerstandsband', 'Elastico di resistenza'],
  'Elíptica': ['Elliptical', 'Elíptica', 'Elliptique', 'Crosstrainer', 'Ellittica'],
  Halteres: ['Dumbbells', 'Mancuernas', 'Haltères', 'Kurzhanteln', 'Manubri'],
  'Hack squat': ['Hack squat', 'Sentadilla hack', 'Hack squat', 'Hackenschmidt', 'Hack squat'],
  Kettlebell: ['Kettlebell', 'Kettlebell', 'Kettlebell', 'Kettlebell', 'Kettlebell'],
  'Máquina': ['Machine', 'Máquina', 'Machine', 'Maschine', 'Macchina'],
  'Máquina de abdominais': ['Ab crunch machine', 'Máquina de abdominales', 'Machine à abdos', 'Bauchmaschine', 'Macchina per addominali'],
  'Máquina de abdução da anca': ['Hip abduction machine', 'Máquina de abductores', 'Machine à abducteurs', 'Abduktorenmaschine', 'Abductor machine'],
  'Máquina de aberturas': ['Chest fly machine', 'Máquina de aperturas', 'Machine à écartés', 'Butterfly-Maschine', 'Macchina per croci'],
  'Máquina de aberturas posteriores': ['Reverse fly machine', 'Máquina de aperturas inversas', 'Machine oiseau', 'Reverse-Butterfly-Maschine', 'Macchina per alzate posteriori'],
  'Máquina de adução da anca': ['Hip adduction machine', 'Máquina de aductores', 'Machine à adducteurs', 'Adduktorenmaschine', 'Adductor machine'],
  'Máquina de bíceps': ['Biceps curl machine', 'Máquina de bíceps', 'Machine à biceps', 'Bizepsmaschine', 'Macchina per bicipiti'],
  'Máquina de elevação lateral': ['Lateral raise machine', 'Máquina de elevaciones laterales', 'Machine élévations latérales', 'Seithebemaschine', 'Macchina per alzate laterali'],
  'Máquina de elevações assistidas': ['Assisted pull-up machine', 'Máquina de dominadas asistidas', 'Machine à tractions assistées', 'Klimmzugmaschine mit Unterstützung', 'Macchina per trazioni assistite'],
  'Máquina de encolhimentos': ['Shrug machine', 'Máquina de encogimientos', 'Machine à shrugs', 'Shrug-Maschine', 'Macchina per scrollate'],
  'Máquina de escadas': ['Stair climber', 'Escaladora', 'Simulateur d’escalier', 'Stairmaster', 'Scala mobile da palestra'],
  'Máquina de extensão de pernas': ['Leg extension machine', 'Máquina de extensión de piernas', 'Machine leg extension', 'Beinstrecker', 'Leg extension'],
  'Máquina de extensão lombar': ['Back extension machine', 'Máquina de extensión lumbar', 'Machine à lombaires', 'Rückenstrecker', 'Macchina per lombari'],
  'Máquina de flexão de pernas': ['Leg curl machine', 'Máquina de curl femoral', 'Machine leg curl', 'Beinbeuger', 'Leg curl'],
  'Máquina de fundos': ['Dip machine', 'Máquina de fondos', 'Machine à dips', 'Dip-Maschine', 'Macchina per dip'],
  'Máquina de fundos com discos': ['Plate-loaded dip machine', 'Máquina de fondos con discos', 'Machine à dips à disques', 'Dip-Maschine mit Scheiben', 'Macchina per dip a dischi'],
  'Máquina de gémeos': ['Calf raise machine', 'Máquina de gemelos', 'Machine à mollets', 'Wadenmaschine', 'Macchina per polpacci'],
  'Máquina de gémeos em pé': ['Standing calf raise machine', 'Máquina de gemelos de pie', 'Machine mollets debout', 'Wadenmaschine stehend', 'Calf in piedi'],
  'Máquina de gémeos sentado': ['Seated calf raise machine', 'Máquina de gemelos sentado', 'Machine mollets assis', 'Wadenmaschine sitzend', 'Calf da seduto'],
  'Máquina de hip thrust': ['Hip thrust machine', 'Máquina de hip thrust', 'Machine hip thrust', 'Hip-Thrust-Maschine', 'Macchina per hip thrust'],
  'Máquina de press de ombros': ['Shoulder press machine', 'Máquina de press de hombros', 'Machine développé épaules', 'Schulterpresse', 'Shoulder press'],
  'Máquina de puxada alta': ['Lat pulldown machine', 'Máquina de jalón al pecho', 'Machine tirage vertical', 'Latzugmaschine', 'Lat machine'],
  'Máquina de remada sentada': ['Seated row machine', 'Máquina de remo sentado', 'Machine tirage horizontal', 'Rudermaschine sitzend', 'Pulley basso'],
  'Máquina de supino': ['Chest press machine', 'Máquina de press de pecho', 'Machine développé couché', 'Brustpresse', 'Chest press'],
  'Máquina de tríceps': ['Triceps extension machine', 'Máquina de tríceps', 'Machine à triceps', 'Trizepsmaschine', 'Macchina per tricipiti'],
  'Máquina Scott': ['Preacher curl machine', 'Máquina Scott', 'Machine pupitre Larry Scott', 'Scott-Curl-Maschine', 'Panca Scott a macchina'],
  'Máquina Smith': ['Smith machine', 'Máquina Smith', 'Barre guidée', 'Multipresse', 'Multipower'],
  'Mini banda elástica': ['Loop band', 'Minibanda', 'Mini-bande', 'Miniband', 'Mini band'],
  Paralelas: ['Dip station', 'Paralelas', 'Barres parallèles', 'Dipstation', 'Parallele'],
  Passadeira: ['Treadmill', 'Cinta de correr', 'Tapis roulant', 'Laufband', 'Tapis roulant'],
  'Peck deck': ['Pec deck', 'Pec deck', 'Pec deck', 'Butterfly', 'Pec deck'],
  'Peso corporal': ['Bodyweight', 'Peso corporal', 'Poids du corps', 'Körpergewicht', 'Corpo libero'],
  'Prensa de pernas': ['Leg press', 'Prensa de piernas', 'Presse à cuisses', 'Beinpresse', 'Leg press'],
  'Remo ergométrico': ['Rowing machine', 'Remo', 'Rameur', 'Rudergerät', 'Vogatore'],
  'Roda abdominal': ['Ab wheel', 'Rueda abdominal', 'Roue abdominale', 'Bauchroller', 'Ruota addominale'],
  'Rolo de punhos': ['Wrist roller', 'Rodillo de muñeca', 'Rouleau poignets', 'Wrist Roller', 'Rullo per polsi'],
  'Saco de areia': ['Sandbag', 'Saco de arena', 'Sac de sable', 'Sandsack', 'Sacco di sabbia'],
  SkiErg: ['SkiErg', 'SkiErg', 'SkiErg', 'SkiErg', 'SkiErg'],
  'Treinador de suspensão': ['Suspension trainer', 'Entrenador en suspensión', 'Sangles de suspension', 'Schlingentrainer', 'Suspension trainer'],
  'Trenó': ['Sled', 'Trineo', 'Traîneau', 'Schlitten', 'Slitta'],
};

const COLUMN = { pt: -1, en: 0, es: 1, fr: 2, de: 3, it: 4 }[language];
const ALL: Row = ['All', 'Todos', 'Tous', 'Alle', 'Tutti'];

// Values the person typed, or not listed, are shown as they are.
const label = (table: Record<string, Row>, value: string) => {
  if (COLUMN < 0) return value;
  if (value === 'Todos') return ALL[COLUMN];
  return Object.hasOwn(table, value) ? table[value][COLUMN] : value;
};

export const muscleLabel = (value: string) => label(MUSCLES, value);
export const equipmentLabel = (value: string) => label(EQUIPMENT, value);
