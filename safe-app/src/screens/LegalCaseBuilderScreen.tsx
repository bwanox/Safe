import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Alert,
  Image,
  Platform,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { COLORS, SIZES, SHADOWS } from '../constants/theme';
import {
  saveLegalCase,
  LegalCase,
  EvidenceItem,
  EvidenceTag,
  EVIDENCE_TAG_META,
  getEvidence,
  addEvidenceItem,
  updateEvidenceItem,
  deleteEvidenceItem,
  TimelineEntry,
  getTimeline,
  addTimelineEntry,
  deleteTimelineEntry,
  deleteTimelineEntriesForEvidence,
  deleteAllCaseData,
  getUserCode,
} from '../services/storage';
import { getLegalKBStatus, uploadLawPDF, LegalKBStatus, analyzeEvidenceFile, readFileContent } from '../services/api';
import { haptic } from '../utils/haptics';
import { useAppLanguage } from '../context/AppLanguageContext';
import { SupportedAppLanguage } from '../services/storage';

interface Props {
  onClose: () => void;
}

type Tab = 'evidence' | 'timeline' | 'questionnaire' | 'database';

interface Step {
  key: string;
  question: string;
  type: 'text' | 'yesno';
  evidencePrompt?: boolean;
}

const COPY: Record<SupportedAppLanguage, any> = {
  english: {
    title: 'My Case File',
    tabs: {
      evidence: ['Evidence', 'Files'],
      timeline: ['Timeline', 'Events'],
      questionnaire: ['Questions', 'Intake'],
      database: ['Laws', 'Legal DB'],
    },
    upload: ['Photos', 'Camera', 'Document'],
    evidenceCount: (count: number) => `${count} evidence item${count === 1 ? '' : 's'}`,
    analyzing: 'Analyzing...',
    privacy: 'Files are stored on this device. Some analysis may use SAFE backend services.',
    noEvidence: 'No evidence yet. Add your first item above.',
    addDescription: 'Add a description...',
    tapDescription: 'Tap to add a description...',
    analyzingItem: 'SAFE is analyzing...',
    wipeCase: 'Delete my case file',
    chooseTag: 'Choose a tag',
    searchEvents: 'Search events...',
    all: 'All',
    from: 'From',
    to: 'To',
    results: (shown: number, total: number) => `${shown} / ${total} results`,
    entries: (count: number) => `${count} entries`,
    oldest: 'Oldest first',
    newest: 'Newest first',
    addEvent: 'Add event',
    clearTimeline: 'Clear all',
    clearTimelineTitle: 'Clear timeline',
    clearTimelineBody: 'Delete everything?',
    eventPlaceholder: 'What happened...',
    cancel: 'Cancel',
    save: 'Save',
    noTimeline: 'No events in the timeline yet.',
    introTitle: 'My Case File',
    introSubtitle: "I'll ask you a few questions. Answer only what you know.",
    introNote: "It's okay if you don't have everything right now.",
    start: 'Start',
    answerPlaceholder: 'Your answer...',
    yes: 'Yes',
    no: 'No',
    evidencePrompt: 'Do you have evidence for this? Add it here.',
    completedTitle: 'Case documented',
    completedSubtitle: 'Your file is saved',
    export: 'Share PDF dossier',
    lawyer: 'Find legal help',
    dbTitle: 'Legal database',
    dbOffline: 'No connection to the server',
    dbUpdated: 'Last updated',
    addLaw: 'Add a new law',
    addLawSub: 'Upload a PDF law document to store it in the database.',
    uploading: 'Uploading...',
    uploadPdf: 'Upload PDF',
    sources: 'Available laws',
    dbInfo: 'Laws are stored locally on the device after indexing.',
    problem: 'Problem',
    smallProblem: 'Something small went wrong. Please try again.',
    deleteCaseTitle: 'Delete my case file',
    deleteCaseBody: 'This cannot be undone. Everything will be deleted.',
    confirmDelete: 'Yes, delete all',
    noAction: 'No',
    saveDone: 'Saved',
    pdfSaved: 'Document saved locally.',
    sourcePromptTitle: 'Law source name',
    sourcePromptBody: 'What is the name of this document? (for example: Penal Code, Law 103-13)',
    uploadFailed: 'Upload failed',
    cameraPermission: 'Camera permission is required.',
    removeEvidenceTitle: 'Delete evidence',
    removeEvidenceBody: 'Do you really want to delete this evidence?',
    removeEventTitle: 'Delete event',
    removeEventBody: 'Do you want to delete this timeline event?',
    followUps: {
      witnesses: 'Add their names:',
      priorThreats: 'What happened?',
      evidenceAgainst: 'What do they have?',
    },
    steps: [
      { key: 'description', question: 'What happened?', type: 'text' },
      { key: 'date', question: 'When did it happen? (date or time)', type: 'text' },
      { key: 'involvedParties', question: 'Who was involved? (optional)', type: 'text' },
      { key: 'hasEvidence', question: 'Do you have evidence? (screenshots, recordings)', type: 'yesno', evidencePrompt: true },
      { key: 'contactedSince', question: 'Did they contact you again after that?', type: 'yesno', evidencePrompt: true },
      { key: 'feelingSafe', question: 'Do you feel safe right now?', type: 'yesno' },
      { key: 'witnesses', question: 'Do you have witnesses?', type: 'yesno' },
      { key: 'priorThreats', question: 'Were there earlier threats too?', type: 'yesno' },
      { key: 'evidenceAgainst', question: 'Do you know if they have evidence against you?', type: 'yesno' },
    ],
    lawyers: [
      { name: 'Legal Aid', desc: 'Free legal support through Moroccan courts when available.' },
      { name: 'ADFM', desc: 'Democratic Association of Women in Morocco' },
      { name: 'Jossour FFM', desc: 'Moroccan women support network and legal guidance' },
      { name: 'INSAF', desc: 'Support for women in distress' },
      { name: 'AMDH', desc: 'Moroccan Association for Human Rights' },
      { name: 'Casablanca Bar', desc: '05 22 27 07 70' },
      { name: 'Rabat Bar', desc: '05 37 73 29 47' },
    ],
    fallbackImage: 'Image',
    fallbackAudio: 'Audio',
    fallbackVideo: 'Video',
    fallbackDocument: 'Document',
    uploaded: 'uploaded',
    unsupportedAnalysis: 'SAFE could not analyze this file type. Add a manual description.',
    failedAnalysis: 'SAFE could not analyze this file. Save a manual description.',
    openingPdf: 'Opening PDF...',
    indexingPdf: 'Indexing and saving...',
    indexed: (count: number) => `Done. ${count} segments indexed.`,
    defaultLawName: 'Moroccan Law',
  },
  french: {
    title: 'Mon dossier',
    tabs: {
      evidence: ['Preuves', 'Fichiers'],
      timeline: ['Chronologie', 'Evenements'],
      questionnaire: ['Questions', 'Intake'],
      database: ['Lois', 'Base legale'],
    },
    upload: ['Photos', 'Camera', 'Document'],
    evidenceCount: (count: number) => `${count} preuve${count === 1 ? '' : 's'}`,
    analyzing: 'Analyse...',
    privacy: "Les fichiers restent sur cet appareil. Certaines analyses peuvent utiliser le backend de SAFE.",
    noEvidence: "Aucune preuve pour l'instant. Ajoute-en une au-dessus.",
    addDescription: 'Ajouter une description...',
    tapDescription: 'Touchez pour ajouter une description...',
    analyzingItem: 'SAFE analyse...',
    wipeCase: 'Supprimer mon dossier',
    chooseTag: 'Choisir une etiquette',
    searchEvents: 'Rechercher des evenements...',
    all: 'Tout',
    from: 'Du',
    to: 'Au',
    results: (shown: number, total: number) => `${shown} / ${total} resultats`,
    entries: (count: number) => `${count} entrees`,
    oldest: 'Plus anciens',
    newest: 'Plus recents',
    addEvent: 'Ajouter un evenement',
    clearTimeline: 'Tout effacer',
    clearTimelineTitle: 'Effacer la chronologie',
    clearTimelineBody: 'Tout supprimer ?',
    eventPlaceholder: "Qu'est-ce qui s'est passe...",
    cancel: 'Annuler',
    save: 'Enregistrer',
    noTimeline: 'Aucun evenement dans la chronologie.',
    introTitle: 'Mon dossier',
    introSubtitle: 'Je vais te poser quelques questions. Reponds seulement a ce que tu sais.',
    introNote: "Ce n'est pas grave si tu n'as pas tout maintenant.",
    start: 'Commencer',
    answerPlaceholder: 'Ta reponse...',
    yes: 'Oui',
    no: 'Non',
    evidencePrompt: 'Tu as des preuves pour ca ? Ajoute-les ici.',
    completedTitle: 'Dossier enregistre',
    completedSubtitle: 'Ton dossier est documente',
    export: 'Partager le PDF',
    lawyer: 'Trouver une aide legale',
    dbTitle: 'Base juridique',
    dbOffline: 'Pas de connexion au serveur',
    dbUpdated: 'Derniere mise a jour',
    addLaw: 'Ajouter une nouvelle loi',
    addLawSub: 'Importer un PDF juridique pour le stocker dans la base.',
    uploading: 'Import...',
    uploadPdf: 'Importer le PDF',
    sources: 'Lois disponibles',
    dbInfo: 'Les lois sont stockees localement apres indexation.',
    problem: 'Probleme',
    smallProblem: 'Petit probleme. Reessaie.',
    deleteCaseTitle: 'Supprimer mon dossier',
    deleteCaseBody: 'Cette action est irreversible.',
    confirmDelete: 'Oui, tout supprimer',
    noAction: 'Non',
    saveDone: 'Enregistre',
    pdfSaved: 'Document enregistre localement.',
    sourcePromptTitle: 'Nom de la source',
    sourcePromptBody: 'Quel est le nom de ce document ? (ex: Code penal, Loi 103-13)',
    uploadFailed: 'Echec de l import',
    cameraPermission: 'La permission camera est necessaire.',
    removeEvidenceTitle: 'Supprimer la preuve',
    removeEvidenceBody: 'Veux-tu vraiment supprimer cette preuve ?',
    removeEventTitle: 'Supprimer l evenement',
    removeEventBody: 'Veux-tu supprimer cet evenement ?',
    followUps: {
      witnesses: 'Ajoute leurs noms :',
      priorThreats: "Qu'est-ce qui s'est passe ?",
      evidenceAgainst: 'Qu est-ce qu ils ont ?',
    },
    steps: [
      { key: 'description', question: "Qu'est-ce qui s'est passe ?", type: 'text' },
      { key: 'date', question: 'Quand est-ce arrive ? (date ou heure)', type: 'text' },
      { key: 'involvedParties', question: 'Qui etait implique ? (optionnel)', type: 'text' },
      { key: 'hasEvidence', question: 'As-tu des preuves ? (captures, enregistrements)', type: 'yesno', evidencePrompt: true },
      { key: 'contactedSince', question: 'Est-ce qu ils t ont recontacte depuis ?', type: 'yesno', evidencePrompt: true },
      { key: 'feelingSafe', question: 'Est-ce que tu te sens en securite maintenant ?', type: 'yesno' },
      { key: 'witnesses', question: 'As-tu des temoins ?', type: 'yesno' },
      { key: 'priorThreats', question: 'Y avait-il des menaces avant aussi ?', type: 'yesno' },
      { key: 'evidenceAgainst', question: 'Sais-tu s ils ont des preuves contre toi ?', type: 'yesno' },
    ],
    lawyers: [
      { name: 'Aide Juridictionnelle', desc: 'Aide legale gratuite quand elle est disponible au tribunal.' },
      { name: 'ADFM', desc: 'Association Democratique des Femmes du Maroc' },
      { name: 'Jossour FFM', desc: 'Soutien et orientation juridique pour les femmes' },
      { name: 'INSAF', desc: 'Soutien aux femmes en detresse' },
      { name: 'AMDH', desc: 'Association Marocaine des Droits Humains' },
      { name: 'Barreau de Casablanca', desc: '05 22 27 07 70' },
      { name: 'Barreau de Rabat', desc: '05 37 73 29 47' },
    ],
    fallbackImage: 'Image',
    fallbackAudio: 'Audio',
    fallbackVideo: 'Video',
    fallbackDocument: 'Document',
    uploaded: 'importe',
    unsupportedAnalysis: "SAFE n'a pas pu analyser ce type de fichier. Ajoute une description manuelle.",
    failedAnalysis: "SAFE n'a pas pu analyser ce fichier. Enregistre une description manuelle.",
    openingPdf: 'Ouverture du PDF...',
    indexingPdf: 'Indexation et sauvegarde...',
    indexed: (count: number) => `Termine. ${count} segments indexes.`,
    defaultLawName: 'Loi marocaine',
  },
  darija: {
    title: 'ملف قضيتي',
    tabs: {
      evidence: ['الأدلة', 'Evidence'],
      timeline: ['التسلسل', 'Timeline'],
      questionnaire: ['الأسئلة', 'Questions'],
      database: ['القوانين', 'Laws DB'],
    },
    upload: ['Tswer', 'Camera', 'Doc'],
    evidenceCount: (count: number) => `3ndek ${count} dalil`,
    analyzing: 'Analyzing...',
    privacy: 'Ghadi itsena3 f telefonek gha. Ma kayb3t walu.',
    noEvidence: 'Mazal ma3ndek ta dalil. Zid wa7ed mn lfou9.',
    addDescription: 'Zid description...',
    tapDescription: 'Tap bash tzid description...',
    analyzingItem: 'SAFE kaytahlel...',
    wipeCase: 'Msa7 ملف قضيتي kllu',
    chooseTag: 'Khter tag',
    searchEvents: 'Search events...',
    all: 'All',
    from: 'From',
    to: 'To',
    results: (shown: number, total: number) => `${shown} / ${total} results`,
    entries: (count: number) => `${count} entries`,
    oldest: 'Oldest first',
    newest: 'Newest first',
    addEvent: 'Zid 7aditha',
    clearTimeline: 'Msa7 klha',
    clearTimelineTitle: 'Msa7 timeline',
    clearTimelineBody: 'Klha?',
    eventPlaceholder: 'Chnou wq3...',
    cancel: 'Lga',
    save: 'Hfed',
    noTimeline: 'Mazal ma kayn ta 7aditha f timeline.',
    introTitle: 'ملف قضيتي',
    introSubtitle: 'Ghadi ns2lek sh7al men su2al. Jaweb gha lli t3ref.',
    introNote: 'Ma3ndeksh walu daba? Ma kayn bash.',
    start: 'Bda',
    answerPlaceholder: 'Jawbek...',
    yes: 'Ah',
    no: 'La',
    evidencePrompt: '3ndek shi dalil 3la hada? Zidu hna',
    completedTitle: 'L9adiya mt9ayda',
    completedSubtitle: 'القضية ديالك متوثقة',
    export: 'Sifet Dossier PDF',
    lawyer: 'L9a muhami',
    dbTitle: 'Qa3idat l-9awanin',
    dbOffline: 'Ma kaynsh connection m3a server',
    dbUpdated: 'Dernier update',
    addLaw: 'Zid 9anun jdid',
    addLawSub: 'Upload PDF dyal l-9anun (Code Pénal, Loi 103-13, etc.) bach t7fed f database.',
    uploading: 'Uploading...',
    uploadPdf: 'Upload PDF',
    sources: 'L-9awanin li kaynin',
    dbInfo: 'L-9awanin kayt7fdo localement f telephone. Ma khassch internet bach t9asshem.',
    problem: 'Mushkil',
    smallProblem: 'Shi mushkil s9ir. 3awd men fadlak.',
    deleteCaseTitle: 'Msa7 ملف قضيتي kllu',
    deleteCaseBody: 'Had l3maliya ma 3ndhash rja3. Kulshi ghadi yitmsa7.',
    confirmDelete: 'Ah, msa7 klshi',
    noAction: 'La',
    saveDone: 'Thfed',
    pdfSaved: 'Document saved locally.',
    sourcePromptTitle: 'Smiya dyal l-9anun',
    sourcePromptBody: 'Chnu smit had l-wathi9a? (ex: Code Pénal, Loi 103-13)',
    uploadFailed: 'Upload failed',
    cameraPermission: 'Khssek t3ti l2idn l camera',
    removeEvidenceTitle: 'Msa7 dalil',
    removeEvidenceBody: 'Wash bsa7 bghiti tmsa7 had dalil?',
    removeEventTitle: 'Msa7',
    removeEventBody: 'Wash bghiti tmsa7 had l7aditha?',
    followUps: {
      witnesses: 'Zid smiyathom:',
      priorThreats: 'Chnou wq3:',
      evidenceAgainst: 'Chnou 3ndu:',
    },
    steps: [
      { key: 'description', question: 'Chnou waq3?', type: 'text' },
      { key: 'date', question: 'Fuqash waq3? (tarikh wlla wa9t)', type: 'text' },
      { key: 'involvedParties', question: 'Shkun kan m3ni? (gha ila bghiti)', type: 'text' },
      { key: 'hasEvidence', question: '3ndek shi dalil? (screenshots, tsjilat)', type: 'yesno', evidencePrompt: true },
      { key: 'contactedSince', question: 'Wash twaslu m3ak mn b3d?', type: 'yesno', evidencePrompt: true },
      { key: 'feelingSafe', question: 'Wash daba 7as/7asa b laman?', type: 'yesno' },
      { key: 'witnesses', question: 'Wash 3ndek shuhud?', type: 'yesno' },
      { key: 'priorThreats', question: 'Wash wq3at shi ttehdidat ukhra 9bel?', type: 'yesno' },
      { key: 'evidenceAgainst', question: 'Wash 3rfti ila 3ndu shi dalil 3lik?', type: 'yesno' },
    ],
    lawyers: [
      { name: 'Aide Juridictionnelle', desc: 'Msa3da 9anounya majjanya f ay mahkama' },
      { name: 'ADFM', desc: 'Association Démocratique des Femmes du Maroc' },
      { name: 'Jossour FFM', desc: 'Forum des Femmes Marocaines — da3m 9anouni' },
      { name: 'INSAF', desc: 'Solidarité avec les Femmes en Détresse' },
      { name: 'AMDH', desc: 'Association Marocaine des Droits Humains' },
      { name: 'Barreau de Casablanca', desc: '05 22 27 07 70' },
      { name: 'Barreau de Rabat', desc: '05 37 73 29 47' },
    ],
    fallbackImage: 'Tswira',
    fallbackAudio: 'Sawt',
    fallbackVideo: 'Video',
    fallbackDocument: 'Wathi9a',
    uploaded: 'uploaded',
    unsupportedAnalysis: 'SAFE ma9darch y7lel had naw3 dial fichier. Kteb description b yadek.',
    failedAnalysis: 'SAFE ma9darch y7lel — hfed description b yadek.',
    openingPdf: 'Kay7ell l-PDF...',
    indexingPdf: 'Kay9asem w kay7fed...',
    indexed: (count: number) => `Tamma! ${count} segments.`,
    defaultLawName: 'Moroccan Law',
  },
};

const TAG_OPTIONS: EvidenceTag[] = ['threat', 'harassment', 'contact', 'manipulation', 'context', 'protective'];

const CATEGORY_ICONS: Record<string, string> = {
  incident: '⚡', evidence: '📎', legal: '⚖️', contact: '📞', analysis: '📊', manual: '✏️',
};

function genId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

export default function LegalCaseBuilderScreen({ onClose }: Props) {
  const { preferredLanguage } = useAppLanguage();
  const copy = COPY[preferredLanguage] ?? COPY.darija;
  const steps: Step[] = copy.steps;
  const lawyerResources = copy.lawyers;
  const [activeTab, setActiveTab] = useState<Tab>('evidence');
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [userCode, setUserCode] = useState('');

  // Questionnaire state
  const [currentStep, setCurrentStep] = useState(-1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [textInput, setTextInput] = useState('');
  const [completed, setCompleted] = useState(false);
  const [showLawyers, setShowLawyers] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [showFollowUp, setShowFollowUp] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Timeline add
  const [addingEvent, setAddingEvent] = useState(false);
  const [eventDesc, setEventDesc] = useState('');

  // Evidence description edit
  const [editingDescId, setEditingDescId] = useState<string | null>(null);
  const [editDescText, setEditDescText] = useState('');

  // Timeline search/filter
  const [tlSearch, setTlSearch] = useState('');
  const [tlCategoryFilter, setTlCategoryFilter] = useState<string>('all');
  const [tlDateFrom, setTlDateFrom] = useState('');
  const [tlDateTo, setTlDateTo] = useState('');
  const [tlShowFilters, setTlShowFilters] = useState(false);
  const [tlSortAsc, setTlSortAsc] = useState(false);

  // Analysis state
  const [analyzingIds, setAnalyzingIds] = useState<Set<string>>(new Set());
  const [analysisStages, setAnalysisStages] = useState<Map<string, string>>(new Map());
  const [expandedConvIds, setExpandedConvIds] = useState<Set<string>>(new Set());
  // Cache file content at pick time (blob URIs expire on web)
  const prefetchedContentRef = React.useRef<Map<string, { fileContent: string; contentType: 'text' | 'base64' }>>(new Map());
  // Animated progress bar
  const progressAnim = React.useRef(new Animated.Value(0)).current;

  const setStage = (id: string, stage: string) =>
    setAnalysisStages((prev) => new Map(prev).set(id, stage));
  const clearStage = (id: string) =>
    setAnalysisStages((prev) => { const m = new Map(prev); m.delete(id); return m; });

  // Legal database state
  const [kbStatus, setKbStatus] = useState<LegalKBStatus | null>(null);
  const [uploadingLaw, setUploadingLaw] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [ev, tl, code] = await Promise.all([getEvidence(), getTimeline(), getUserCode()]);
    setEvidence(ev);
    setTimeline(tl);
    if (code) setUserCode(code);
    // Load legal KB status
    try {
      const status = await getLegalKBStatus();
      setKbStatus(status);
    } catch {
      // Backend may not support legal KB yet
    }
    // Re-analyze items that were never analyzed or only got a fallback "uploaded" entry
    const FALLBACK_PHRASES = ['kaytahlel', 'Wathi9a uploaded', 'ma9darch y7lel'];
    const unanalyzed = ev.filter((item) =>
      item.type !== 'audio' && item.type !== 'video' && (
        !item.analysisComplete ||
        FALLBACK_PHRASES.some(p => (item.safeAssessment || '').includes(p))
      )
    );
    for (const item of unanalyzed) {
      runAnalysis(item);
    }
  };

  // ─── EVIDENCE VAULT ───

  const ANALYZABLE_TYPES = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif',
    'application/pdf', 'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];

  const canAnalyze = (mimeType: string) =>
    ANALYZABLE_TYPES.includes(mimeType) || mimeType.startsWith('image/') || mimeType.startsWith('text/');

  const addFallbackTimelineEntry = async (item: EvidenceItem) => {
    const typeLabel = item.type === 'image' ? `🖼️ ${copy.fallbackImage}` :
                      item.type === 'audio' ? `🎙️ ${copy.fallbackAudio}` :
                      item.type === 'video' ? `🎥 ${copy.fallbackVideo}` : `📄 ${copy.fallbackDocument}`;
    await addTimelineEntry({
      id: `ev_${item.id}_upload`,
      date: item.createdAt,
      description: `${typeLabel} ${copy.uploaded}: ${item.fileName}`,
      category: 'evidence',
      source: 'auto',
      linkedEvidenceIds: [item.id],
      createdAt: item.createdAt,
    });
  };

  const runAnalysis = async (item: EvidenceItem, prefetchedContent?: { fileContent: string; contentType: 'text' | 'base64' }) => {
    const mimeType = item.mimeType || (item.type === 'image' ? 'image/jpeg' : 'application/octet-stream');
    // Use cached content if available (needed on web where blob URIs expire)
    const cached = prefetchedContent || prefetchedContentRef.current.get(item.id);

    if (!canAnalyze(mimeType)) {
      // Unsupported type — still add a basic timeline entry
      await addFallbackTimelineEntry(item);
      await updateEvidenceItem(item.id, {
        analysisComplete: true,
        safeAssessment: copy.unsupportedAnalysis,
      });
      setEvidence(await getEvidence());
      setTimeline(await getTimeline());
      return;
    }

    setAnalyzingIds((prev) => new Set(prev).add(item.id));
    setStage(item.id, 'Reading file...');
    // Remove any previously generated entries for this evidence before re-adding
    await deleteTimelineEntriesForEvidence(item.id);
    try {
      setStage(item.id, 'Sending to SAFE...');
      const result = await analyzeEvidenceFile(item.uri, item.fileName, mimeType, item.id, undefined, cached);
      setStage(item.id, 'Extracting events...');
      await updateEvidenceItem(item.id, {
        tag: result.suggestedTag as EvidenceItem['tag'],
        relevance: result.suggestedRelevance,
        safeAssessment: result.safeAssessment,
        isConversation: result.isConversation,
        parsedMessages: result.parsedMessages,
        conversationPlatform: result.analysis?.platform,
        analysisComplete: true,
        analysisSummary: result.analysis?.summary,
        threatLevel: result.analysis?.threatLevel,
      });
      // Add auto-generated timeline entries (or fallback if none returned)
      const entries = result.timelineEntries || [];
      if (entries.length > 0) {
        for (const entry of entries) {
          await addTimelineEntry(entry as any);
        }
      } else {
        await addFallbackTimelineEntry(item);
      }
      setEvidence(await getEvidence());
      setTimeline(await getTimeline());
      haptic.success();
    } catch (e: any) {
      console.error('[Evidence Analysis] FAILED:', e?.message || e);
      await addFallbackTimelineEntry(item);
      await updateEvidenceItem(item.id, {
        analysisComplete: true,
        safeAssessment: copy.failedAnalysis,
      });
      setEvidence(await getEvidence());
      setTimeline(await getTimeline());
    } finally {
      setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(item.id); return s; });
      clearStage(item.id);
    }
  };

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 0.8,
    });
    if (!result.canceled) {
      const newItems: EvidenceItem[] = [];
      for (const asset of result.assets) {
        const isVideo = asset.type === 'video' || (asset.uri && asset.uri.match(/\.(mp4|mov)$/i));
        const item: EvidenceItem = {
          id: genId(),
          type: isVideo ? 'video' : 'image',
          uri: asset.uri,
          fileName: asset.fileName || `photo_${Date.now()}`,
          mimeType: asset.mimeType,
          description: '',
          tag: 'context',
          relevance: 'MEDIUM',
          safeAssessment: copy.analyzingItem,
          analysisComplete: false,
          createdAt: Date.now(),
        };
        await addEvidenceItem(item);
        newItems.push(item);
      }
      haptic.success();
      setEvidence(await getEvidence());
      for (const item of newItems) {
        const mimeType = item.mimeType || 'image/jpeg';
        try {
          const cached = await readFileContent(item.uri, mimeType);
          prefetchedContentRef.current.set(item.id, cached);
          runAnalysis(item, cached);
        } catch {
          runAnalysis(item);
        }
      }
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { Alert.alert(copy.problem, copy.cameraPermission); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const item: EvidenceItem = {
        id: genId(), type: 'image', uri: asset.uri,
        fileName: `camera_${Date.now()}.jpg`, mimeType: 'image/jpeg',
        description: '', tag: 'context', relevance: 'MEDIUM',
        safeAssessment: copy.analyzingItem, analysisComplete: false,
        createdAt: Date.now(),
      };
      await addEvidenceItem(item);
      haptic.success();
      setEvidence(await getEvidence());
      try {
        const cached = await readFileContent(asset.uri, 'image/jpeg');
        prefetchedContentRef.current.set(item.id, cached);
        runAnalysis(item, cached);
      } catch {
        runAnalysis(item);
      }
    }
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'audio/*'],
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets?.[0]) {
      const doc = result.assets[0];
      const isAudio = doc.mimeType?.startsWith('audio');
      const item: EvidenceItem = {
        id: genId(), type: isAudio ? 'audio' : 'document',
        uri: doc.uri, fileName: doc.name || `doc_${Date.now()}`,
        mimeType: doc.mimeType, description: '', tag: 'context',
        relevance: 'MEDIUM', safeAssessment: copy.analyzingItem, analysisComplete: false,
        createdAt: Date.now(),
      };
      await addEvidenceItem(item);
      haptic.success();
      setEvidence(await getEvidence());
      if (!isAudio) {
        // Read content NOW while URI is still valid (blob URIs expire on web)
        try {
          const mimeType = doc.mimeType || 'text/plain';
          const cached = await readFileContent(doc.uri, mimeType);
          prefetchedContentRef.current.set(item.id, cached);
          runAnalysis(item, cached);
        } catch {
          runAnalysis(item);
        }
      }
    }
  };

  const handleDeleteEvidence = (id: string) => {
    const doDelete = async () => {
      await deleteEvidenceItem(id);
      setEvidence(await getEvidence());
      haptic.light();
    };
    if (Platform.OS === 'web') {
      if ((window as any).confirm(copy.removeEvidenceBody)) doDelete();
    } else {
      Alert.alert(copy.removeEvidenceTitle, copy.removeEvidenceBody, [
        { text: copy.noAction, style: 'cancel' },
        { text: copy.confirmDelete, style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const handleTagChange = async (id: string, tag: EvidenceTag) => {
    await updateEvidenceItem(id, { tag });
    setEvidence(await getEvidence());
  };

  const handleSaveDesc = async (id: string) => {
    await updateEvidenceItem(id, { description: editDescText });
    setEditingDescId(null);
    setEditDescText('');
    setEvidence(await getEvidence());
  };

  // ─── TIMELINE ───

  const handleAddEvent = async () => {
    if (!eventDesc.trim()) return;
    const entry: TimelineEntry = {
      id: genId(), date: Date.now(), description: eventDesc.trim(),
      category: 'manual', source: 'manual', linkedEvidenceIds: [], createdAt: Date.now(),
    };
    await addTimelineEntry(entry);
    setTimeline(await getTimeline());
    setEventDesc('');
    setAddingEvent(false);
    haptic.success();
  };

  const handleDeleteEvent = (id: string) => {
    const doDelete = async () => {
      await deleteTimelineEntry(id);
      setTimeline(await getTimeline());
    };
    if (Platform.OS === 'web') {
      if ((window as any).confirm(copy.removeEventBody)) doDelete();
    } else {
      Alert.alert(copy.removeEventTitle, copy.removeEventBody, [
        { text: copy.noAction, style: 'cancel' },
        { text: copy.yes, style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const sortedTimeline = [...timeline]
    .filter((e) => {
      if (tlSearch.trim()) {
        const q = tlSearch.toLowerCase();
        if (!e.description.toLowerCase().includes(q)) return false;
      }
      if (tlCategoryFilter !== 'all' && e.category !== tlCategoryFilter) return false;
      if (tlDateFrom) {
        const from = new Date(tlDateFrom).getTime();
        if (!isNaN(from) && e.date < from) return false;
      }
      if (tlDateTo) {
        const to = new Date(tlDateTo).getTime() + 86400000;
        if (!isNaN(to) && e.date > to) return false;
      }
      return true;
    })
    .sort((a, b) => tlSortAsc ? a.date - b.date : b.date - a.date);

  // ─── QUESTIONNAIRE ───

  const handleStart = () => setCurrentStep(0);

  const handleTextAnswer = () => {
    if (!textInput.trim()) return;
    const step = steps[currentStep];
    setAnswers((prev) => ({ ...prev, [step.key]: textInput.trim() }));
    setTextInput('');
    advanceStep();
  };

  const handleYesNo = (value: boolean) => {
    const step = steps[currentStep];
    const ans = value ? copy.yes : copy.no;
    setAnswers((prev) => ({ ...prev, [step.key]: ans }));
    // For yes/no questions with follow-up text (witnesses, prior threats, evidence against)
    if (value && (step.key === 'witnesses' || step.key === 'priorThreats' || step.key === 'evidenceAgainst')) {
      setShowFollowUp(step.key);
      return;
    }
    advanceStep();
  };

  const handleFollowUp = () => {
    if (showFollowUp && followUpText.trim()) {
      setAnswers((prev) => ({ ...prev, [showFollowUp + '_detail']: followUpText.trim() }));
    }
    setFollowUpText('');
    setShowFollowUp(null);
    advanceStep();
  };

  const advanceStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 200);
    } else {
      setCompleted(true);
      // Auto-add to timeline
      addTimelineEntry({
        id: genId(), date: Date.now(),
        description: answers.description || copy.completedTitle,
        category: 'legal', source: 'auto', linkedEvidenceIds: [], createdAt: Date.now(),
      }).then(() => getTimeline().then(setTimeline));
    }
  };

  // ─── PDF EXPORT ───

  const generateDossierHTML = (): string => {
    const dateStr = new Date().toLocaleDateString('fr-MA', { year: 'numeric', month: 'long', day: 'numeric' });
    const caseId = 'CASE-' + Date.now().toString(36).toUpperCase();
    const sortedTl = [...timeline].sort((a, b) => a.date - b.date);

    const questFields = steps.map((s) => {
      const val = answers[s.key] || '—';
      const detail = answers[s.key + '_detail'] || '';
      return `<div class="field"><div class="label">${s.question}</div><div class="value">${val}${detail ? ' — ' + detail : ''}</div></div>`;
    }).join('');

    const timelineRows = sortedTl.map((e) => {
      const d = new Date(e.date).toLocaleDateString('fr-MA', { year: 'numeric', month: 'short', day: 'numeric' });
      return `<tr><td style="color:#E8A87C;font-weight:600;white-space:nowrap;padding-right:16px">${d}</td><td>${e.description}</td></tr>`;
    }).join('');

    const evidenceRows = evidence.map((e, i) => {
      const meta = EVIDENCE_TAG_META[e.tag];
      const d = new Date(e.createdAt).toLocaleDateString('fr-MA', { year: 'numeric', month: 'short', day: 'numeric' });
      return `<div class="ev-card"><div class="ev-num">Dalil #${i + 1}</div><div class="ev-desc">${e.description || 'Bla description'}</div><div class="ev-meta">${d} · <span style="color:${meta.color}">${meta.label}</span> · ${e.relevance}</div><div class="ev-safe">${e.safeAssessment}</div></div>`;
    }).join('');

    return `<!DOCTYPE html><html dir="ltr" lang="fr"><head><meta charset="UTF-8"><style>
body{font-family:-apple-system,sans-serif;padding:40px;color:#1a1a1a;line-height:1.6;background:#fff}
h1{color:#4A6FA5;border-bottom:2px solid #E8A87C;padding-bottom:10px;font-size:22px}
h2{color:#4A6FA5;font-size:17px;margin-top:36px;border-bottom:1px solid #eee;padding-bottom:6px}
.cover{text-align:center;padding:60px 0;border-bottom:2px solid #E8A87C}
.cover h1{border:none;font-size:28px}
.meta{color:#999;font-size:13px;margin:4px 0}
.field{margin:14px 0;padding:10px 0;border-bottom:1px solid #f0f0f0}
.label{font-weight:600;color:#666;font-size:12px;text-transform:uppercase;letter-spacing:1px}
.value{margin-top:4px;font-size:15px;color:#222}
table{width:100%;border-collapse:collapse;margin-top:12px}
td{padding:8px 0;border-bottom:1px solid #f5f5f5;font-size:14px;vertical-align:top}
.ev-card{background:#FAFAFA;border-left:3px solid #E8A87C;padding:12px;margin:10px 0;border-radius:4px}
.ev-num{font-weight:700;color:#4A6FA5;font-size:13px}
.ev-desc{margin:4px 0;font-size:14px}
.ev-meta{font-size:12px;color:#888}
.ev-safe{font-size:12px;color:#8B5A2B;font-style:italic;margin-top:4px}
.disclaimer{margin-top:40px;padding:16px;background:#FFF8F0;border-left:3px solid #E8A87C;border-radius:4px;font-size:13px;color:#8B5A2B}
.footer{margin-top:32px;font-size:11px;color:#bbb;text-align:center}
</style></head><body>
<div class="cover"><h1>${copy.title}</h1><p class="meta">SAFE — Confidential</p><p class="meta">${caseId} · ${dateStr}</p><p class="meta">${copy.evidenceCount(evidence.length)} · ${copy.entries(timeline.length)}</p></div>
<h2>Case Summary / ملخص القضية</h2>${questFields}
${sortedTl.length > 0 ? `<h2>Timeline / تسلسل الأحداث</h2><table>${timelineRows}</table>` : ''}
${evidence.length > 0 ? `<h2>Evidence Index / فهرس الأدلة</h2>${evidenceRows}` : ''}
<h2>Legal Resources / موارد قانونية</h2>${lawyerResources.map((r: { name: string; desc: string }) => `<p><strong>${r.name}</strong> — ${r.desc}</p>`).join('')}
<div class="disclaimer">Had lwrqa machi dalil rasmi. Khssk teshawer m3a muhami.<br><em>Ce document n'est pas une preuve officielle. Consultez un avocat.</em></div>
<div class="footer">SAFE — سايف</div></body></html>`;
  };

  const handleExportPDF = async () => {
    try {
      const html = generateDossierHTML();
      const { uri } = await Print.printToFileAsync({ html });
      const caseId = 'CASE-' + Date.now().toString(36).toUpperCase();
      const legalCase: LegalCase = {
        id: caseId, createdAt: Date.now(),
        description: answers.description || '', date: answers.date || '',
        involvedParties: answers.involvedParties || '',
        hasEvidence: answers.hasEvidence === copy.yes,
        contactedSince: answers.contactedSince === copy.yes,
        feelingSafe: answers.feelingSafe === copy.yes, htmlContent: html,
        witnesses: answers.witnesses_detail,
        priorThreats: answers.priorThreats_detail,
        evidenceAgainst: answers.evidenceAgainst_detail,
      };
      await saveLegalCase(legalCase);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: copy.title });
      } else {
        Alert.alert(copy.saveDone, copy.pdfSaved);
      }
      haptic.success();
    } catch (e) {
      Alert.alert(copy.problem, copy.smallProblem);
      console.error('PDF error:', e);
    }
  };

  const handleEmergencyWipe = () => {
    const doWipe = async () => {
      await deleteAllCaseData();
      setEvidence([]);
      setTimeline([]);
      setAnswers({});
      setCurrentStep(-1);
      setCompleted(false);
      haptic.warning();
    };
    if (Platform.OS === 'web') {
      if ((window as any).confirm(`${copy.deleteCaseTitle}? ${copy.deleteCaseBody}`)) doWipe();
    } else {
      Alert.alert(
        copy.deleteCaseTitle,
        copy.deleteCaseBody,
        [
          { text: copy.noAction, style: 'cancel' },
          { text: copy.confirmDelete, style: 'destructive', onPress: doWipe },
        ]
      );
    }
  };

  // ─── RENDER ───

  const renderTabs = () => (
    <View style={styles.tabBar}>
      {([
        { key: 'evidence' as Tab, label: copy.tabs.evidence[0], sub: copy.tabs.evidence[1], count: evidence.length },
        { key: 'timeline' as Tab, label: copy.tabs.timeline[0], sub: copy.tabs.timeline[1], count: timeline.length },
        { key: 'questionnaire' as Tab, label: copy.tabs.questionnaire[0], sub: copy.tabs.questionnaire[1], count: null },
        { key: 'database' as Tab, label: copy.tabs.database[0], sub: copy.tabs.database[1], count: kbStatus?.totalChunks ?? null },
      ]).map((tab) => (
        <TouchableOpacity
          key={tab.key}
          style={[styles.tab, activeTab === tab.key && styles.tabActive]}
          onPress={() => setActiveTab(tab.key)}
        >
          <Text style={[styles.tabLabel, activeTab === tab.key && styles.tabLabelActive]}>
            {tab.label}
          </Text>
          <Text style={[styles.tabSub, activeTab === tab.key && styles.tabSubActive]}>
            {tab.sub}{tab.count !== null ? ` (${tab.count})` : ''}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderEvidenceTab = () => (
    <ScrollView contentContainerStyle={styles.tabContent}>
      {/* Upload buttons */}
      <View style={styles.uploadRow}>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickImages}>
          <Text style={styles.uploadEmoji}>📸</Text>
          <Text style={styles.uploadLabel}>{copy.upload[0]}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.uploadBtn} onPress={takePhoto}>
          <Text style={styles.uploadEmoji}>📷</Text>
          <Text style={styles.uploadLabel}>{copy.upload[1]}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickDocument}>
          <Text style={styles.uploadEmoji}>📄</Text>
          <Text style={styles.uploadLabel}>{copy.upload[2]}</Text>
        </TouchableOpacity>
      </View>

      {/* Evidence counter */}
      <Text style={[styles.evidenceCounter, evidence.length > 0 && { color: COLORS.accent }]}>
        {copy.evidenceCount(evidence.length)}
      </Text>

      {/* Global analysis progress bar */}
      {analyzingIds.size > 0 && (() => {
        const total = evidence.filter(e => e.type !== 'audio' && e.type !== 'video').length;
        const done = total - analyzingIds.size;
        const pct = total > 0 ? done / total : 0;
        const stages = Array.from(analysisStages.values());
        const currentStage = stages[0] || copy.analyzing;
        return (
          <View style={styles.progressContainer}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>🔍 {currentStage}</Text>
              <Text style={styles.progressCount}>{done}/{total}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(pct * 100)}%` as any }]} />
            </View>
          </View>
        );
      })()}

      {/* Privacy notice */}
      <View style={styles.privacyNote}>
        <Ionicons name="shield-checkmark" size={14} color={COLORS.textMuted} />
        <Text style={styles.privacyText}>{copy.privacy}</Text>
      </View>

      {/* Evidence cards */}
      {evidence.length === 0 && (
        <Text style={styles.emptyText}>{copy.noEvidence}</Text>
      )}
      {evidence.map((item) => {
        const meta = EVIDENCE_TAG_META[item.tag];
        const dateStr = new Date(item.createdAt).toLocaleDateString('fr-MA', {
          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        });
        return (
          <View key={item.id} style={styles.evidenceCard}>
            <View style={styles.evCardTop}>
              {item.type === 'image' ? (
                <Image source={{ uri: item.uri }} style={styles.evThumb} />
              ) : (
                <View style={[styles.evThumb, styles.evIconThumb]}>
                  <Ionicons
                    name={item.type === 'audio' ? 'mic' : item.type === 'video' ? 'videocam' : 'document-text'}
                    size={24} color={COLORS.accent}
                  />
                </View>
              )}
              <View style={styles.evInfo}>
                <Text style={styles.evFileName} numberOfLines={1}>{item.fileName}</Text>
                <Text style={styles.evDate}>{dateStr}</Text>
                {/* Tag */}
                <View style={styles.evTagRow}>
                  <View style={[styles.evTagBadge, { borderColor: meta.color }]}>
                    <Text style={{ fontSize: 10 }}>{meta.emoji}</Text>
                    <Text style={[styles.evTagText, { color: meta.color }]}>{meta.label}</Text>
                  </View>
                  <View style={[styles.evRelevanceBadge, {
                    backgroundColor: item.relevance === 'HIGH' ? 'rgba(232,88,88,0.15)' :
                      item.relevance === 'MEDIUM' ? COLORS.accentDim : 'rgba(74,86,104,0.15)',
                  }]}>
                    <Text style={[styles.evRelevanceText, {
                      color: item.relevance === 'HIGH' ? COLORS.danger :
                        item.relevance === 'MEDIUM' ? COLORS.accent : COLORS.textMuted,
                    }]}>{item.relevance}</Text>
                  </View>
                </View>
              </View>
              {/* Action buttons */}
              <View style={styles.evActions}>
                {!analyzingIds.has(item.id) && item.type !== 'audio' && item.type !== 'video' && (
                  <TouchableOpacity
                    style={styles.evActionBtn}
                    onPress={async () => {
                      await updateEvidenceItem(item.id, { analysisComplete: false });
                      const fresh = (await getEvidence()).find(e => e.id === item.id);
                      if (fresh) runAnalysis(fresh);
                    }}
                  >
                    <Ionicons name="refresh" size={16} color={COLORS.accent} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.evActionBtn}
                  onPress={() => handleDeleteEvidence(item.id)}
                >
                  <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Description */}
            {editingDescId === item.id ? (
              <View style={styles.evDescEdit}>
                <TextInput
                  style={styles.evDescInput}
                  value={editDescText}
                  onChangeText={setEditDescText}
                  placeholder={copy.addDescription}
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                />
                <TouchableOpacity onPress={() => handleSaveDesc(item.id)}>
                  <Ionicons name="checkmark-circle" size={24} color={COLORS.accent} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => { setEditingDescId(item.id); setEditDescText(item.description); }}>
                <Text style={styles.evDesc}>
                  {item.description || copy.tapDescription}
                </Text>
              </TouchableOpacity>
            )}

            {/* Analysis status / SAFE assessment */}
            {analyzingIds.has(item.id) ? (
              <View style={styles.evAnalyzing}>
                <Text style={styles.evAnalyzingText}>🔍 {copy.analyzingItem}</Text>
              </View>
            ) : (
              <Text style={styles.evAssessment}>SAFE: {item.safeAssessment}</Text>
            )}

            {/* Conversation view */}
            {item.isConversation && item.parsedMessages && item.parsedMessages.length > 0 && (
              <View style={styles.convContainer}>
                <TouchableOpacity
                  style={styles.convToggle}
                  onPress={() => setExpandedConvIds((prev) => {
                    const s = new Set(prev);
                    s.has(item.id) ? s.delete(item.id) : s.add(item.id);
                    return s;
                  })}
                >
                  <Text style={styles.convToggleText}>
                    {item.conversationPlatform || 'Chat'} · {item.parsedMessages.length} messages
                    {'  '}{expandedConvIds.has(item.id) ? '▲' : '▼'}
                  </Text>
                  {item.threatLevel && item.threatLevel !== 'NONE' && (
                    <View style={[
                      styles.threatBadge,
                      { backgroundColor: item.threatLevel === 'HIGH' ? 'rgba(232,88,88,0.2)' : 'rgba(232,168,124,0.2)' }
                    ]}>
                      <Text style={[
                        styles.threatBadgeText,
                        { color: item.threatLevel === 'HIGH' ? '#E85858' : '#E8A87C' }
                      ]}>{item.threatLevel}</Text>
                    </View>
                  )}
                </TouchableOpacity>

                {expandedConvIds.has(item.id) && (
                  <View style={styles.convMessages}>
                    {item.parsedMessages.map((msg, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.msgBubble,
                          msg.sender === 'user' ? styles.msgBubbleUser : styles.msgBubbleThem,
                        ]}
                      >
                        {msg.timestamp && (
                          <Text style={styles.msgTime}>{msg.timestamp}</Text>
                        )}
                        <Text style={[
                          styles.msgText,
                          msg.sender === 'user' ? styles.msgTextUser : styles.msgTextThem,
                        ]}>{msg.content}</Text>
                        {msg.tags && msg.tags.filter(t => t !== 'contact').map((tag) => (
                          <Text key={tag} style={styles.msgTag}>
                            {tag === 'threat' ? '🔴 Ta7did' : tag === 'coercion' ? '🟠 I9rah' : '🟡 Tla3ob'}
                          </Text>
                        ))}
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        );
      })}

      {/* Emergency wipe */}
      {evidence.length > 0 && (
        <TouchableOpacity style={styles.wipeBtn} onPress={handleEmergencyWipe}>
          <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
          <Text style={styles.wipeText}>{copy.wipeCase}</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );

  const showTagPicker = (evidenceId: string) => {
    const buttons = TAG_OPTIONS.map((tag) => {
      const m = EVIDENCE_TAG_META[tag];
      return { text: `${m.emoji} ${m.label}`, onPress: () => handleTagChange(evidenceId, tag) };
    });
    Alert.alert(copy.chooseTag, '', [...buttons, { text: copy.cancel, style: 'cancel' as const }]);
  };

  const TL_CATEGORIES = ['all', 'evidence', 'incident', 'threat', 'contact', 'legal', 'manual'];
  const activeFilters = tlSearch.trim() || tlCategoryFilter !== 'all' || tlDateFrom || tlDateTo;

  const renderTimelineTab = () => (
    <ScrollView contentContainerStyle={styles.tabContent}>
      {/* Search bar */}
      <View style={styles.tlSearchRow}>
        <View style={styles.tlSearchBox}>
          <Ionicons name="search" size={15} color={COLORS.textMuted} />
          <TextInput
            style={styles.tlSearchInput}
            value={tlSearch}
            onChangeText={setTlSearch}
            placeholder={copy.searchEvents}
            placeholderTextColor={COLORS.textMuted}
          />
          {tlSearch.length > 0 && (
            <TouchableOpacity onPress={() => setTlSearch('')}>
              <Ionicons name="close-circle" size={15} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[styles.tlFilterToggle, tlShowFilters && styles.tlFilterToggleActive]}
          onPress={() => setTlShowFilters(v => !v)}
        >
          <Ionicons name="options" size={16} color={tlShowFilters ? COLORS.accent : COLORS.textMuted} />
          {activeFilters && <View style={styles.tlFilterDot} />}
        </TouchableOpacity>
      </View>

      {/* Expanded filters */}
      {tlShowFilters && (
        <View style={styles.tlFiltersPanel}>
          {/* Category chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tlChipRow}>
            {TL_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.tlChip, tlCategoryFilter === cat && styles.tlChipActive]}
                onPress={() => setTlCategoryFilter(cat)}
              >
                <Text style={[styles.tlChipText, tlCategoryFilter === cat && styles.tlChipTextActive]}>
                  {cat === 'all' ? `🗂 ${copy.all}` : cat === 'evidence' ? '📎 Evidence' : cat === 'incident' ? '⚡ Incident' : cat === 'threat' ? '🔴 Threat' : cat === 'contact' ? '🔵 Contact' : cat === 'legal' ? '⚖️ Legal' : '✏️ Manual'}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {/* Date range */}
          <View style={styles.tlFilterDateRow}>
            <View style={styles.tlDateField}>
              <Text style={styles.tlDateLabel}>{copy.from}</Text>
              <TextInput
                style={styles.tlDateInput}
                value={tlDateFrom}
                onChangeText={setTlDateFrom}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <View style={styles.tlDateField}>
              <Text style={styles.tlDateLabel}>{copy.to}</Text>
              <TextInput
                style={styles.tlDateInput}
                value={tlDateTo}
                onChangeText={setTlDateTo}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            {(tlDateFrom || tlDateTo) && (
              <TouchableOpacity onPress={() => { setTlDateFrom(''); setTlDateTo(''); }}>
                <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Results count + sort toggle */}
      <View style={styles.tlResultRow}>
        {activeFilters
          ? <Text style={styles.tlResultCount}>{copy.results(sortedTimeline.length, timeline.length)}</Text>
          : <Text style={styles.tlResultCount}>{copy.entries(timeline.length)}</Text>
        }
        <TouchableOpacity
          style={styles.tlSortBtn}
          onPress={() => setTlSortAsc(v => !v)}
        >
          <Ionicons name={tlSortAsc ? 'arrow-up' : 'arrow-down'} size={13} color={COLORS.accent} />
          <Text style={styles.tlSortBtnText}>{tlSortAsc ? copy.oldest : copy.newest}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.timelineActions}>
        <TouchableOpacity
          style={styles.addEventBtn}
          onPress={() => setAddingEvent(!addingEvent)}
        >
          <Ionicons name="add-circle" size={18} color={COLORS.accent} />
          <Text style={styles.addEventText}>{copy.addEvent}</Text>
        </TouchableOpacity>
        {timeline.length > 0 && (
          <TouchableOpacity
            style={styles.clearTimelineBtn}
            onPress={() => {
              const doClear = async () => {
                const { saveTimeline } = await import('../services/storage');
                await saveTimeline([]);
                setTimeline([]);
              };
              if (Platform.OS === 'web') {
                if ((window as any).confirm(`${copy.clearTimelineTitle}?`)) doClear();
              } else {
                Alert.alert(copy.clearTimelineTitle, copy.clearTimelineBody, [
                  { text: copy.noAction, style: 'cancel' },
                  { text: copy.yes, style: 'destructive', onPress: doClear },
                ]);
              }
            }}
          >
            <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
            <Text style={styles.clearTimelineBtnText}>{copy.clearTimeline}</Text>
          </TouchableOpacity>
        )}
      </View>

      {addingEvent && (
        <View style={styles.addEventForm}>
          <TextInput
            style={styles.addEventInput}
            value={eventDesc}
            onChangeText={setEventDesc}
            placeholder={copy.eventPlaceholder}
            placeholderTextColor={COLORS.textMuted}
            multiline
          />
          <View style={styles.addEventActions}>
            <TouchableOpacity onPress={() => setAddingEvent(false)}>
              <Text style={styles.cancelText}>{copy.cancel}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveEventBtn, !eventDesc.trim() && { opacity: 0.4 }]}
              onPress={handleAddEvent}
              disabled={!eventDesc.trim()}
            >
              <Text style={styles.saveEventText}>{copy.save}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {sortedTimeline.length === 0 && (
        <Text style={styles.emptyText}>{copy.noTimeline}</Text>
      )}

      {/* Timeline entries */}
      {sortedTimeline.map((entry, idx) => {
        const d = new Date(entry.date);
        const dateStr = d.toLocaleDateString('fr-MA', { month: 'short', day: 'numeric' });
        const timeStr = d.toLocaleTimeString('fr-MA', { hour: '2-digit', minute: '2-digit' });
        const icon = CATEGORY_ICONS[entry.category] || '📌';
        const linkedEvidence = evidence.filter((e) => entry.linkedEvidenceIds.includes(e.id));

        return (
          <View key={entry.id} style={styles.tlEntry}>
            {/* Vertical line */}
            {idx < sortedTimeline.length - 1 && <View style={styles.tlLine} />}
            <View style={styles.tlDot} />
            <View style={styles.tlContent}>
              <View style={styles.tlDateRow}>
                <Text style={styles.tlDate}>{dateStr} · {timeStr}</Text>
                <Text style={{ fontSize: 14 }}>{icon}</Text>
              </View>
              <Text style={styles.tlDesc}>{entry.description}</Text>
              {linkedEvidence.length > 0 && (
                <View style={styles.tlEvidenceRow}>
                  {linkedEvidence.map((e) => (
                    <View key={e.id} style={styles.tlEvidenceThumb}>
                      {e.type === 'image' ? (
                        <Image source={{ uri: e.uri }} style={styles.tlThumbImg} />
                      ) : (
                        <Ionicons name="document" size={14} color={COLORS.accent} />
                      )}
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.tlActions}>
                <Text style={styles.tlSource}>{entry.source}</Text>
                <TouchableOpacity onPress={() => handleDeleteEvent(entry.id)}>
                  <Ionicons name="trash-outline" size={14} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );

  const renderQuestionnaireTab = () => (
    <ScrollView ref={scrollRef} contentContainerStyle={styles.tabContent}>
      {currentStep === -1 && !completed && (
        <View style={styles.introContainer}>
          <View style={styles.introIcon}>
            <Text style={{ fontSize: 36 }}>📁</Text>
          </View>
          <Text style={styles.introTitle}>{copy.introTitle}</Text>
          <Text style={styles.introSubtitle}>{copy.introSubtitle}</Text>
          <Text style={styles.introNote}>{copy.introNote}</Text>
          <TouchableOpacity style={styles.startButton} onPress={handleStart}>
            <Text style={styles.startText}>{copy.start}</Text>
          </TouchableOpacity>
        </View>
      )}

      {currentStep >= 0 && !completed && (
        <View style={styles.questionsContainer}>
          {steps.slice(0, currentStep + 1).map((step) => (
            <View key={step.key} style={styles.questionBlock}>
              <View style={styles.safeMessage}>
                <Text style={styles.questionText}>{step.question}</Text>
              </View>
              {answers[step.key] && (
                <View style={styles.userAnswer}>
                  <Text style={styles.answerText}>{answers[step.key]}</Text>
                  {answers[step.key + '_detail'] && (
                    <Text style={[styles.answerText, { marginTop: 4, fontSize: 13, color: COLORS.textSecondary }]}>
                      {answers[step.key + '_detail']}
                    </Text>
                  )}
                </View>
              )}
            </View>
          ))}

          {/* Follow-up text for witnesses/threats/evidence-against */}
          {showFollowUp && (
            <View style={styles.inputArea}>
              <View style={styles.safeMessage}>
                <Text style={styles.questionText}>
                  {showFollowUp === 'witnesses' ? copy.followUps.witnesses :
                   showFollowUp === 'priorThreats' ? copy.followUps.priorThreats : copy.followUps.evidenceAgainst}
                </Text>
              </View>
              <View style={styles.textInputRow}>
                <TextInput
                  style={styles.textInput}
                  value={followUpText}
                  onChangeText={setFollowUpText}
                  placeholder={copy.answerPlaceholder}
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                />
                <TouchableOpacity style={styles.sendBtn} onPress={handleFollowUp}>
                  <Ionicons name="arrow-up" size={18} color={COLORS.background} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {!showFollowUp && !answers[steps[currentStep].key] && (
            <View style={styles.inputArea}>
              {steps[currentStep].type === 'text' ? (
                <View style={styles.textInputRow}>
                  <TextInput
                    style={styles.textInput}
                    value={textInput}
                    onChangeText={setTextInput}
                    placeholder={copy.answerPlaceholder}
                    placeholderTextColor={COLORS.textMuted}
                    multiline
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, !textInput.trim() && styles.sendBtnDisabled]}
                    onPress={handleTextAnswer}
                    disabled={!textInput.trim()}
                  >
                    <Ionicons name="arrow-up" size={18} color={COLORS.background} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.yesNoRow}>
                  <TouchableOpacity style={styles.yesBtn} onPress={() => handleYesNo(true)}>
                    <Text style={styles.yesBtnText}>{copy.yes}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.noBtn} onPress={() => handleYesNo(false)}>
                    <Text style={styles.noBtnText}>{copy.no}</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Evidence prompt after yes/no */}
              {steps[currentStep].evidencePrompt && answers[steps[currentStep].key] === copy.yes && (
                <TouchableOpacity style={styles.evPromptBtn} onPress={() => { setActiveTab('evidence'); }}>
                  <Ionicons name="attach" size={16} color={COLORS.accent} />
                  <Text style={styles.evPromptText}>{copy.evidencePrompt}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}

      {completed && (
        <View style={styles.completedContainer}>
          <Ionicons name="checkmark-circle" size={48} color={COLORS.success} />
          <Text style={styles.completedTitle}>{copy.completedTitle}</Text>
          <Text style={styles.completedSubtitle}>{copy.completedSubtitle}</Text>

          <TouchableOpacity style={styles.exportButton} onPress={handleExportPDF}>
            <Ionicons name="share-outline" size={18} color={COLORS.background} />
            <Text style={styles.exportText}>{copy.export}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.lawyerButton}
            onPress={() => setShowLawyers(!showLawyers)}
          >
            <Ionicons name="briefcase-outline" size={18} color={COLORS.accent} />
            <Text style={styles.lawyerButtonText}>{copy.lawyer}</Text>
          </TouchableOpacity>

          {showLawyers && (
            <View style={styles.lawyerList}>
              {lawyerResources.map((r: { name: string; desc: string }, idx: number) => (
                <View key={idx} style={styles.lawyerCard}>
                  <Text style={styles.lawyerName}>{r.name}</Text>
                  <Text style={styles.lawyerDesc}>{r.desc}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );

  // ─── LEGAL DATABASE TAB ───

  const handleUploadLawPDF = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const doc = result.assets[0];
      setUploadingLaw(true);
      setUploadProgress(copy.openingPdf);

      // Ask for source name
      Alert.prompt(
        copy.sourcePromptTitle,
        copy.sourcePromptBody,
        [
          { text: copy.cancel, style: 'cancel', onPress: () => setUploadingLaw(false) },
          {
            text: copy.uploadPdf,
            onPress: async (sourceName?: string) => {
              if (!sourceName) {
                setUploadingLaw(false);
                return;
              }
              try {
                setUploadProgress(copy.indexingPdf);
                const response = await uploadLawPDF(doc.uri, doc.name || 'law.pdf', sourceName);
                setUploadProgress(copy.indexed(response.embedded));
                haptic.success();
                // Refresh status
                const status = await getLegalKBStatus();
                setKbStatus(status);
              } catch (e: any) {
                Alert.alert(copy.problem, e.message || copy.uploadFailed);
              } finally {
                setUploadingLaw(false);
                setTimeout(() => setUploadProgress(''), 3000);
              }
            },
          },
        ],
        'plain-text',
        doc.name?.replace('.pdf', '') || copy.defaultLawName
      );
    } catch (e) {
      console.error('Law upload error:', e);
      setUploadingLaw(false);
    }
  };

  const renderDatabaseTab = () => (
    <ScrollView contentContainerStyle={styles.tabContent}>
      {/* Status Card */}
      <View style={styles.dbStatusCard}>
        <View style={styles.dbStatusHeader}>
          <Ionicons name="server" size={24} color={COLORS.accent} />
          <Text style={styles.dbStatusTitle}>{copy.dbTitle}</Text>
        </View>
        <Text style={styles.dbStatusText}>
          {kbStatus
            ? `${kbStatus.totalChunks} segments indexés\n${kbStatus.sources.length} sources`
            : copy.dbOffline}
        </Text>
        {kbStatus?.lastUpdated && (
          <Text style={styles.dbUpdated}>
            {copy.dbUpdated}: {new Date(kbStatus.lastUpdated).toLocaleDateString('fr-MA')}
          </Text>
        )}
      </View>

      {/* Upload Section */}
      <View style={styles.dbUploadSection}>
        <Text style={styles.dbSectionTitle}>{copy.addLaw}</Text>
        <Text style={styles.dbSectionSub}>{copy.addLawSub}</Text>

        <TouchableOpacity
          style={[styles.dbUploadBtn, uploadingLaw && { opacity: 0.6 }]}
          onPress={handleUploadLawPDF}
          disabled={uploadingLaw}
        >
          <Ionicons name="cloud-upload" size={24} color={COLORS.background} />
          <Text style={styles.dbUploadText}>
            {uploadingLaw ? uploadProgress || copy.uploading : copy.uploadPdf}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sources List */}
      {kbStatus && kbStatus.sources.length > 0 && (
        <View style={styles.dbSourcesSection}>
          <Text style={styles.dbSectionTitle}>{copy.sources}</Text>
          {kbStatus.sources.map((source, idx) => (
            <View key={idx} style={styles.dbSourceItem}>
              <Ionicons name="document-text" size={18} color={COLORS.accent} />
              <Text style={styles.dbSourceName}>{source}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Info */}
      <View style={styles.dbInfoBox}>
        <Ionicons name="information-circle" size={18} color={COLORS.textMuted} />
        <Text style={styles.dbInfoText}>{copy.dbInfo}</Text>
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="chevron-down" size={26} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{copy.title}</Text>
        <TouchableOpacity onPress={handleExportPDF} style={styles.backButton}>
          <Ionicons name="share-outline" size={20} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>

      {renderTabs()}

      {activeTab === 'evidence' && renderEvidenceTab()}
      {activeTab === 'timeline' && renderTimelineTab()}
      {activeTab === 'questionnaire' && renderQuestionnaireTab()}
      {activeTab === 'database' && renderDatabaseTab()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.padding, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  backButton: { padding: 8 },
  headerTitle: {
    color: COLORS.text, fontSize: SIZES.xxl, fontWeight: '700',
    writingDirection: 'rtl',
  },

  // --- Tabs ---
  tabBar: {
    flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  tab: {
    flex: 1, alignItems: 'center', paddingVertical: 12,
  },
  tabActive: {
    borderBottomWidth: 2, borderBottomColor: COLORS.accent,
  },
  tabLabel: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600', writingDirection: 'rtl' },
  tabLabelActive: { color: COLORS.accent },
  tabSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  tabSubActive: { color: COLORS.textSecondary },
  tabContent: { padding: SIZES.padding, paddingBottom: 80 },

  // --- Evidence ---
  uploadRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  uploadBtn: {
    flex: 1, backgroundColor: COLORS.surface, borderRadius: SIZES.radius,
    paddingVertical: 16, alignItems: 'center', gap: 6,
    borderWidth: 1, borderColor: COLORS.border,
  },
  uploadEmoji: { fontSize: 24 },
  uploadLabel: { color: COLORS.textSecondary, fontSize: 12 },
  evidenceCounter: {
    color: COLORS.textMuted, fontSize: SIZES.sm, textAlign: 'center', marginBottom: 8,
  },
  privacyNote: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    justifyContent: 'center', marginBottom: 16, opacity: 0.7,
  },
  privacyText: { color: COLORS.textMuted, fontSize: 11 },
  emptyText: {
    color: COLORS.textMuted, textAlign: 'center', marginTop: 40, fontSize: SIZES.sm,
  },
  evidenceCard: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius, padding: 14,
    marginBottom: 12, borderWidth: 1, borderColor: COLORS.border,
  },
  evCardTop: { flexDirection: 'row', gap: 12 },
  evThumb: { width: 56, height: 56, borderRadius: 8 },
  evIconThumb: {
    backgroundColor: COLORS.accentDim, justifyContent: 'center', alignItems: 'center',
  },
  evInfo: { flex: 1, gap: 3 },
  evFileName: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  evDate: { color: COLORS.textMuted, fontSize: 11 },
  evTagRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  evTagBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2,
  },
  evTagText: { fontSize: 10, fontWeight: '600' },
  evRelevanceBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  evRelevanceText: { fontSize: 10, fontWeight: '700' },
  evMenuBtn: { padding: 4 },
  evDescEdit: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  evDescInput: {
    flex: 1, color: COLORS.text, fontSize: 13, backgroundColor: COLORS.inputBg,
    borderRadius: 8, padding: 8, maxHeight: 60,
  },
  evDesc: { color: COLORS.textMuted, fontSize: 12, marginTop: 8, fontStyle: 'italic' },
  evAssessment: {
    color: COLORS.textMuted, fontSize: 11, marginTop: 6,
    fontStyle: 'italic', borderTopWidth: 1, borderTopColor: COLORS.border,
    paddingTop: 6,
  },
  wipeBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 16, marginTop: 24,
    borderWidth: 1, borderColor: 'rgba(232,88,88,0.3)', borderRadius: SIZES.radius,
  },
  wipeText: { color: COLORS.danger, fontSize: 13, fontWeight: '600' },

  // --- Timeline ---
  addEventBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 12, paddingHorizontal: 16,
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 16,
  },
  addEventText: { color: COLORS.accent, fontSize: SIZES.md, fontWeight: '600' },
  addEventForm: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius, padding: 14,
    marginBottom: 16, borderWidth: 1, borderColor: COLORS.border,
  },
  addEventInput: {
    color: COLORS.text, fontSize: SIZES.md, minHeight: 50, maxHeight: 100,
  },
  addEventActions: {
    flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginTop: 10,
  },
  cancelText: { color: COLORS.textMuted, fontSize: SIZES.sm },
  saveEventBtn: {
    backgroundColor: COLORS.accent, paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: SIZES.radiusSm,
  },
  saveEventText: { color: COLORS.background, fontSize: SIZES.sm, fontWeight: '700' },
  tlEntry: { paddingLeft: 20, marginBottom: 20, position: 'relative' },
  tlLine: {
    position: 'absolute', left: 5, top: 12, bottom: -20,
    width: 1, backgroundColor: COLORS.border,
  },
  tlDot: {
    position: 'absolute', left: 0, top: 6,
    width: 11, height: 11, borderRadius: 6,
    backgroundColor: COLORS.accent,
  },
  tlContent: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius, padding: 14,
    borderWidth: 1, borderColor: COLORS.border,
  },
  tlDateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tlDate: { color: COLORS.accent, fontSize: 12, fontWeight: '600' },
  tlDesc: { color: COLORS.text, fontSize: SIZES.md, marginTop: 6, lineHeight: 22 },
  tlEvidenceRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  tlEvidenceThumb: {
    width: 32, height: 32, borderRadius: 6, backgroundColor: COLORS.accentDim,
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  tlThumbImg: { width: 32, height: 32 },
  tlActions: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8,
  },
  tlSource: { color: COLORS.textMuted, fontSize: 10, textTransform: 'uppercase' },

  // --- Questionnaire ---
  introContainer: { alignItems: 'center', marginTop: 60, gap: 8 },
  introIcon: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.accentDim,
    justifyContent: 'center', alignItems: 'center', marginBottom: 20,
  },
  introTitle: { color: COLORS.text, fontSize: 28, fontWeight: '700', writingDirection: 'rtl' },
  introSubtitle: {
    color: COLORS.textSecondary, fontSize: SIZES.md, textAlign: 'center', lineHeight: 24,
  },
  introNote: {
    color: COLORS.textMuted, fontSize: SIZES.xs, textAlign: 'center', marginTop: 8, marginBottom: 24,
  },
  startButton: {
    backgroundColor: COLORS.accent, paddingHorizontal: 48, paddingVertical: 16, borderRadius: SIZES.radius,
  },
  startText: { color: COLORS.background, fontSize: SIZES.lg, fontWeight: '700' },
  questionsContainer: { gap: 16 },
  questionBlock: { gap: 8 },
  safeMessage: {
    backgroundColor: COLORS.aiBubble, borderRadius: 18, borderBottomLeftRadius: 4, padding: 14,
    borderLeftWidth: 2, borderLeftColor: COLORS.accent, alignSelf: 'flex-start', maxWidth: '85%',
  },
  questionText: { color: COLORS.text, fontSize: SIZES.md, lineHeight: 24 },
  questionAr: { color: COLORS.textMuted, fontSize: SIZES.xs, marginTop: 4, writingDirection: 'rtl' },
  userAnswer: {
    backgroundColor: COLORS.userBubble, borderRadius: 18, borderBottomRightRadius: 4,
    padding: 14, alignSelf: 'flex-end', maxWidth: '78%',
  },
  answerText: { color: COLORS.text, fontSize: SIZES.md },
  inputArea: { marginTop: 8 },
  textInputRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    backgroundColor: COLORS.inputBg, borderRadius: 24,
    paddingLeft: 16, paddingRight: 6, paddingVertical: 6,
  },
  textInput: { flex: 1, color: COLORS.text, fontSize: SIZES.md, paddingVertical: 6, maxHeight: 100 },
  sendBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: COLORS.accent, justifyContent: 'center', alignItems: 'center',
  },
  sendBtnDisabled: { backgroundColor: COLORS.surfaceLight },
  yesNoRow: { flexDirection: 'row', gap: 12 },
  yesBtn: {
    flex: 1, backgroundColor: COLORS.successDim, paddingVertical: 14,
    borderRadius: SIZES.radiusSm, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(82,183,136,0.3)',
  },
  yesBtnText: { color: COLORS.success, fontSize: SIZES.md, fontWeight: '600' },
  noBtn: {
    flex: 1, backgroundColor: COLORS.surface, paddingVertical: 14,
    borderRadius: SIZES.radiusSm, alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.border,
  },
  noBtnText: { color: COLORS.textSecondary, fontSize: SIZES.md, fontWeight: '600' },
  evPromptBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12,
    paddingVertical: 10, paddingHorizontal: 14, backgroundColor: COLORS.accentDim,
    borderRadius: SIZES.radiusSm,
  },
  evPromptText: { color: COLORS.accent, fontSize: 13 },

  // --- Completed ---
  completedContainer: { alignItems: 'center', marginTop: 40, gap: 12 },
  completedTitle: { color: COLORS.text, fontSize: SIZES.xxl, fontWeight: '700', textAlign: 'center' },
  completedSubtitle: {
    color: COLORS.accentSoft, fontSize: SIZES.xl, textAlign: 'center',
    writingDirection: 'rtl', marginBottom: 20,
  },
  exportButton: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.accent,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: SIZES.radius,
    width: '100%', justifyContent: 'center',
  },
  exportText: { color: COLORS.background, fontSize: SIZES.md, fontWeight: '700' },
  lawyerButton: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.surface,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: SIZES.radius,
    width: '100%', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border,
  },
  lawyerButtonText: { color: COLORS.accent, fontSize: SIZES.md, fontWeight: '600' },
  lawyerList: { width: '100%', gap: 8, marginTop: 8 },
  lawyerCard: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusSm, padding: 16,
    borderLeftWidth: 2, borderLeftColor: COLORS.primary,
  },
  lawyerName: { color: COLORS.text, fontSize: SIZES.md, fontWeight: '600' },
  lawyerDesc: { color: COLORS.textMuted, fontSize: SIZES.xs, marginTop: 4 },

  // --- Legal Database ---
  dbStatusCard: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius,
    padding: 20, marginBottom: 20, ...SHADOWS.card,
  },
  dbStatusHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dbStatusTitle: { color: COLORS.text, fontSize: SIZES.lg, fontWeight: '700' },
  dbStatusText: { color: COLORS.textSecondary, fontSize: SIZES.md, lineHeight: 22 },
  dbUpdated: { color: COLORS.textMuted, fontSize: SIZES.xs, marginTop: 8 },
  dbUploadSection: { marginBottom: 24 },
  dbSectionTitle: { color: COLORS.text, fontSize: SIZES.md, fontWeight: '600', marginBottom: 6 },
  dbSectionSub: { color: COLORS.textSecondary, fontSize: SIZES.sm, marginBottom: 16, lineHeight: 20 },
  dbUploadBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: COLORS.accent, paddingVertical: 16, borderRadius: SIZES.radius,
  },
  dbUploadText: { color: COLORS.background, fontSize: SIZES.md, fontWeight: '700' },
  dbSourcesSection: { marginBottom: 20 },
  dbSourceItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.surface, padding: 14, borderRadius: SIZES.radiusSm,
    marginBottom: 8, borderLeftWidth: 2, borderLeftColor: COLORS.accent,
  },
  dbSourceName: { color: COLORS.text, fontSize: SIZES.sm, flex: 1 },
  dbInfoBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: COLORS.accentDim, padding: 14, borderRadius: SIZES.radiusSm,
  },
  dbInfoText: { color: COLORS.textSecondary, fontSize: SIZES.xs, flex: 1, lineHeight: 18 },

  // --- Timeline search & filter ---
  tlSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  tlSearchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusSm,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 10, paddingVertical: 8,
  },
  tlSearchInput: { flex: 1, color: COLORS.text, fontSize: SIZES.sm },
  tlFilterToggle: {
    width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
  },
  tlFilterToggleActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentDim },
  tlFilterDot: {
    position: 'absolute', top: 5, right: 5,
    width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.accent,
  },
  tlFiltersPanel: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radiusSm,
    borderWidth: 1, borderColor: COLORS.border,
    padding: 12, marginBottom: 10, gap: 10,
  },
  tlChipRow: { flexDirection: 'row', marginBottom: 2 },
  tlChip: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, marginRight: 6,
    backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
  },
  tlChipActive: { backgroundColor: COLORS.accentDim, borderColor: COLORS.accent },
  tlChipText: { color: COLORS.textMuted, fontSize: SIZES.xs },
  tlChipTextActive: { color: COLORS.accent, fontWeight: '600' },
  tlFilterDateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tlDateField: { flex: 1, gap: 4 },
  tlDateLabel: { color: COLORS.textMuted, fontSize: SIZES.xs },
  tlDateInput: {
    backgroundColor: COLORS.background, borderRadius: SIZES.radiusSm,
    borderWidth: 1, borderColor: COLORS.border,
    paddingHorizontal: 8, paddingVertical: 6,
    color: COLORS.text, fontSize: SIZES.xs,
  },
  tlResultRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6,
  },
  tlResultCount: { color: COLORS.textMuted, fontSize: SIZES.xs },
  tlSortBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
    backgroundColor: COLORS.accentDim, borderWidth: 1, borderColor: COLORS.accent,
  },
  tlSortBtnText: { color: COLORS.accent, fontSize: SIZES.xs, fontWeight: '600' },

  // --- Timeline actions row ---
  timelineActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  clearTimelineBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
    backgroundColor: 'rgba(232,88,88,0.10)', borderWidth: 1, borderColor: COLORS.danger,
  },
  clearTimelineBtnText: { color: COLORS.danger, fontSize: SIZES.xs, fontWeight: '600' },

  // --- Progress bar + Evidence analysis ---
  progressContainer: {
    backgroundColor: COLORS.surface, borderRadius: SIZES.radius,
    borderWidth: 1, borderColor: COLORS.border,
    padding: 12, marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8,
  },
  progressLabel: { color: COLORS.accent, fontSize: SIZES.sm, fontWeight: '600' },
  progressCount: { color: COLORS.textMuted, fontSize: SIZES.xs },
  progressTrack: {
    height: 4, backgroundColor: COLORS.border, borderRadius: 2, overflow: 'hidden',
  },
  progressFill: {
    height: 4, backgroundColor: COLORS.accent, borderRadius: 2,
    minWidth: 4,
  },

  evAnalyzing: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 6, paddingHorizontal: 10,
    backgroundColor: COLORS.accentDim, borderRadius: SIZES.radiusSm, marginTop: 8,
  },
  evAnalyzingText: { color: COLORS.accent, fontSize: SIZES.xs, fontStyle: 'italic' },
  evActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  evActionBtn: {
    width: 30, height: 30, borderRadius: 8,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
  },

  // --- Conversation view ---
  convContainer: {
    marginTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10,
  },
  convToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 6,
  },
  convToggleText: { color: COLORS.accent, fontSize: SIZES.sm, fontWeight: '600', flex: 1 },
  threatBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
  },
  threatBadgeText: { fontSize: 10, fontWeight: '700' },
  convMessages: { marginTop: 10, gap: 8 },
  msgBubble: {
    maxWidth: '80%', padding: 10, borderRadius: 12, marginVertical: 2,
  },
  msgBubbleUser: {
    alignSelf: 'flex-end', backgroundColor: COLORS.accentDim,
    borderBottomRightRadius: 2,
  },
  msgBubbleThem: {
    alignSelf: 'flex-start', backgroundColor: COLORS.surface,
    borderBottomLeftRadius: 2, borderWidth: 1, borderColor: COLORS.border,
  },
  msgTime: { color: COLORS.textMuted, fontSize: 9, marginBottom: 3 },
  msgText: { fontSize: SIZES.sm, lineHeight: 18 },
  msgTextUser: { color: COLORS.text },
  msgTextThem: { color: COLORS.text },
  msgTag: { fontSize: 9, color: COLORS.textMuted, marginTop: 4 },
});
