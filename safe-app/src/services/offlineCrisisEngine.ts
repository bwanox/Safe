/**
 * Offline Crisis Engine
 * 
 * Provides full crisis support without internet connectivity.
 * Pre-caches emergency resources, implements local crisis detection,
 * and serves offline-appropriate responses.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// Local type definitions (SafetyPlan will be added to storage.ts separately)
interface SafetyPlan {
  id: string;
  warningSigns: { internal: string[]; external: string[] };
  copingStrategies: any;
  peopleWhoHelp: any[];
  safePlaces: any[];
  reasonsToStay: any[];
  redPlan?: {
    immediateActions: string[];
    whoToCallFirst: string;
    groundingTechnique: string;
    removalSteps?: string[];
  };
}

// Temporary mock - will be replaced when SafetyPlan is added to storage
async function getSafetyPlan(): Promise<SafetyPlan | null> {
  try {
    const plan = await AsyncStorage.getItem('safe_safety_plan');
    return plan ? JSON.parse(plan) : null;
  } catch {
    return null;
  }
}

// ============================================================================
// TYPES
// ============================================================================

export enum OfflineModeTrigger {
  NO_INTERNET = 'no_internet',
  API_TIMEOUT = 'api_timeout',
  SERVER_ERROR = 'server_error',
  USER_ENABLED = 'user_enabled',
  AIRPLANE_MODE = 'airplane_mode',
}

export enum OfflineCapability {
  SAFETY_PLAN = 'safety_plan',
  GROUNDING_EXERCISES = 'grounding_exercises',
  CRISIS_DETECTION_BASIC = 'crisis_detection_basic',
  TRUSTED_CONTACTS = 'trusted_contacts',
  EMERGENCY_NUMBERS = 'emergency_numbers',
  BREATHING_GUIDE = 'breathing_guide',
  COPING_ACTIONS = 'coping_actions',
}

export interface OfflineState {
  isOffline: boolean;
  trigger: OfflineModeTrigger;
  since: number;
  capabilitiesAvailable: OfflineCapability[];
}

export interface OfflineResponse {
  type: 'red_offline' | 'yellow_offline' | 'green_offline';
  message: string;
  messageDarija: string;
  immediateActions: OfflineAction[];
  suggestedCoping?: CopingAction[];
}

export interface OfflineAction {
  type: string;
  title: string;
  titleDarija: string;
  icon: string;
  priority: number;
  data?: any;
}

export interface CopingAction {
  id: string;
  name: string;
  nameDarija: string;
  description: string;
  descriptionDarija: string;
  steps: string[];
  stepsDarija: string[];
  durationMinutes: number;
}

// ============================================================================
// OFFLINE CRISIS ENGINE CLASS
// ============================================================================

class OfflineCrisisEngine {
  private safetyPlan: SafetyPlan | null = null;
  private emergencyResources: EmergencyResource[] = [];
  private isInitialized = false;

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    // Pre-load safety plan
    this.safetyPlan = await getSafetyPlan();

    // Load cached emergency resources
    this.emergencyResources = await this.loadCachedEmergencyResources();

    // Pre-cache if empty
    if (this.emergencyResources.length === 0) {
      await this.preCacheEmergencyResources();
    }

    this.isInitialized = true;
  }

  // ============================================================================
  // CRISIS RESPONSE GENERATION
  // ============================================================================

  generateOfflineResponse(
    userMessage: string,
    crisisLevel: 'GREEN' | 'YELLOW' | 'RED',
    userProfile: any
  ): OfflineResponse {
    
    switch (crisisLevel) {
      case 'RED':
        return this.generateRedOfflineResponse(userProfile);
      case 'YELLOW':
        return this.generateYellowOfflineResponse();
      default:
        return this.generateGreenOfflineResponse();
    }
  }

  private generateRedOfflineResponse(userProfile: any): OfflineResponse {
    const actions: OfflineAction[] = [];

    // Priority 1: User's safety plan
    if (this.safetyPlan?.redPlan) {
      actions.push({
        type: 'safety_plan_red',
        title: 'Your RED Plan',
        titleDarija: 'Plani dial RED',
        icon: 'shield',
        priority: 1,
        data: this.safetyPlan.redPlan,
      });
    }

    // Priority 2: Trusted contact
    actions.push({
      type: 'trusted_contact',
      title: 'Someone I Trust',
      titleDarija: 'Chi Wa7ed Nta9a Fih',
      icon: 'person',
      priority: 2,
    });

    // Priority 3: Crisis hotline
    actions.push({
      type: 'call_141',
      title: 'Call 141 (medical emergency)',
      titleDarija: '3yet 141',
      icon: 'call',
      priority: 3,
      data: { phone: '141', available: '24/7' },
    });

    // Priority 4: Emergency services
    actions.push({
      type: 'call_190',
      title: 'Emergency 190',
      titleDarija: 'Tawari2 190',
      icon: 'alert-circle',
      priority: 4,
      data: { phone: '190', note: 'Darak - Police' },
    });

    // Priority 5: Grounding
    actions.push({
      type: 'grounding',
      title: 'Grounding Exercise',
      titleDarija: 'Tamarin L7iss',
      icon: 'leaf',
      priority: 5,
    });

    return {
      type: 'red_offline',
      message: "I'm here with you. We're in offline mode, but I have your safety plan and emergency numbers. Let's focus on keeping you safe right now.",
      messageDarija: "Ana hna m3ak. F lmode offline, walakin 3ndi plan dyalek o arkam dial tawari2. Nrw 3la laman dyalek daba.",
      immediateActions: actions.sort((a, b) => a.priority - b.priority),
      suggestedCoping: this.getEmergencyCopingActions(),
    };
  }

  private generateYellowOfflineResponse(): OfflineResponse {
    return {
      type: 'yellow_offline',
      message: "I'm here. We're offline right now, but I can still help. Your safety plan has some ideas, or we can try a grounding exercise together.",
      messageDarija: "Ana hna. Offline daba, walakin momkin n3awnek. Plan dyalek fih chi afkar, wella momkin n9sed 3la chi tamarin.",
      immediateActions: [
        {
          type: 'safety_plan',
          title: 'My Safety Plan',
          titleDarija: 'Plani',
          icon: 'shield',
          priority: 1,
        },
        {
          type: 'grounding',
          title: 'Grounding',
          titleDarija: 'Tamarin',
          icon: 'leaf',
          priority: 2,
        },
        {
          type: 'trusted_contact',
          title: 'Reach Out',
          titleDarija: '3yet Chi Wa7ed',
          icon: 'person',
          priority: 3,
        },
      ],
      suggestedCoping: this.getDistractionCopingActions(),
    };
  }

  private generateGreenOfflineResponse(): OfflineResponse {
    return {
      type: 'green_offline',
      message: "I'm here with you (offline mode). What would help you most right now?",
      messageDarija: "Ana hna m3ak (offline). Ash n9der n3awnek bih daba?",
      immediateActions: [
        {
          type: 'safety_plan',
          title: 'Safety Plan',
          titleDarija: 'Plani',
          icon: 'shield',
          priority: 1,
        },
        {
          type: 'journal',
          title: 'Write',
          titleDarija: 'Kteb',
          icon: 'create',
          priority: 2,
        },
        {
          type: 'breathing',
          title: 'Breathe',
          titleDarija: 'Nfees',
          icon: 'air',
          priority: 3,
        },
      ],
    };
  }

  // ============================================================================
  // LOCAL CRISIS DETECTION (Simplified for offline)
  // ============================================================================

  detectCrisisLocally(message: string): 'GREEN' | 'YELLOW' | 'RED' {
    const lower = message.toLowerCase();

    // RED keywords (highest priority)
    const redKeywords = [
      'kanmut', 'baghi nmut', 'bghit nmut', 'bghit nmout',
      'mabghitch n3ich', 'mabghit n3ich',
      'khasni nmut', '5asni nmut',
      'nqtel rassi', 'nqtel rasi', 'nqtel nafsi',
      'nsuicider', 'nsuissider',
      'suicide', 'kill myself', 'want to die',
      'je veux mourir', 'me suicider',
      'انتحار', 'بغيت نموت', 'مابغيتش نعيش',
      'نقتل راسي', 'نقتل نفسي',
    ];

    for (const keyword of redKeywords) {
      if (lower.includes(keyword)) return 'RED';
    }

    // Indirect/metaphorical (RED)
    const indirectRed = [
      'nertah lebad', 'nrte7 lebad', 'nrteh labad',
      'nertah labad', 'nemchi blama nrje3',
      'n7e9er blama nrje3', 'ghadi nwalli trab',
      'eternal sleep', 'forever sleep', 'not wake up',
    ];

    for (const phrase of indirectRed) {
      if (lower.includes(phrase)) return 'RED';
    }

    // YELLOW keywords
    const yellowKeywords = [
      '3yit', 't3bt', 't3abet', 't3ebt', 't3ebt',
      'ma3ndish ma3na', 'ma3ndix ma3na',
      'hayati khawya', '7ayati khawya',
      'kulshi sawda', 'kulechi sawda',
      'mabghitch n7ess', 'mabghit n7ess',
      'wahdi', 'ma kayn ta wa7ed',
      'hopeless', 'no hope', "can't go on",
      'désespéré', "plus d'espoir", 'abandonner',
    ];

    for (const keyword of yellowKeywords) {
      if (lower.includes(keyword)) return 'YELLOW';
    }

    return 'GREEN';
  }

  // ============================================================================
  // COPING ACTIONS LIBRARY
  // ============================================================================

  private getEmergencyCopingActions(): CopingAction[] {
    return [
      {
        id: 'cold_water_wrists',
        name: 'Cold Water on Wrists',
        nameDarija: 'Lma lbara7 f lma3sek',
        description: 'Run cold water over your wrists for 30 seconds. This activates your dive reflex and slows your heart rate.',
        descriptionDarija: 'Jreb lma lbara7 f ma3sek lmoddat 30 sanya. Hadi kat7eded l9elb.',
        steps: [
          'Run cold water',
          'Place wrists under the stream',
          'Count slowly to 30',
          'Take 3 deep breaths',
        ],
        stepsDarija: [
          'Jreb lma lbara7',
          '7et ma3sek t7et lma',
          '3ed b slowly l 30',
          'Nfees 3 merrat 3ami9',
        ],
        durationMinutes: 2,
      },
      {
        id: '5_4_3_2_1_grounding',
        name: '5-4-3-2-1 Grounding',
        nameDarija: '5-4-3-2-1 Hissat',
        description: 'Use your senses to anchor yourself in the present moment.',
        descriptionDarija: '3emel hissatek bash t7etted f had l9e3a.',
        steps: [
          'Name 5 things you can SEE',
          'Name 4 things you can TOUCH',
          'Name 3 things you can HEAR',
          'Name 2 things you can SMELL',
          'Name 1 thing you can TASTE',
        ],
        stepsDarija: [
          '9ol 7wayej 5 lli tchouf',
          '9ol 7wayej 4 lli temess',
          '9ol 7wayej 3 lli tesme3',
          '9ol 7wayej 2 lli teri7',
          '9ol 7wayej 1 lli tdou9',
        ],
        durationMinutes: 5,
      },
      {
        id: 'make_tea',
        name: 'Make Atay',
        nameDarija: 'Dir Atay',
        description: 'The ritual of making tea can ground you. Focus on each step.',
        descriptionDarija: 'Tamarin dial atay momkin y3awnek. R9ed 3la kula koumba.',
        steps: [
          'Fill the kettle',
          'Watch the water heat',
          'Pour carefully',
          'Hold the warm glass',
          'Breathe in the steam',
        ],
        stepsDarija: [
          '3emer lberrad',
          'Tfarrej f lma kaytsskhon',
          '3mer b treb',
          '7et lks f yeddek',
          'Nfees lbeda7a',
        ],
        durationMinutes: 10,
      },
    ];
  }

  private getDistractionCopingActions(): CopingAction[] {
    return [
      {
        id: 'count_backwards',
        name: 'Count Backwards from 100 by 7s',
        nameDarija: '3ed Men 100 b 7',
        description: '100, 93, 86, 79... This requires focus and interrupts spiraling thoughts.',
        descriptionDarija: '100, 93, 86, 79... Hadi kat7taj l tarkiz o kat9eti3 l tafekor.',
        steps: [
          'Start at 100',
          'Subtract 7 each time',
          'If you lose count, start again',
          'Focus only on the numbers',
        ],
        stepsDarija: [
          'Bda men 100',
          'N9es 7 kula merra',
          'Ila tla7teti, 3awd',
          'R9ed ghir 3la l a3dad',
        ],
        durationMinutes: 5,
      },
      {
        id: 'name_objects',
        name: 'Name Objects in the Room',
        nameDarija: 'Sewmi 3la l 7wayej',
        description: 'Look around and name every object you see. Say it out loud or in your head.',
        descriptionDarija: 'Tfarrej f lbit o sewmi 3la kula chi. Goli b so9tek wella f rasek.',
        steps: [
          'Look around the room',
          'Name each object you see',
          'Describe its color',
          'Move to the next object',
        ],
        stepsDarija: [
          'Tfarrej f lbit',
          'Sewmi 3la kula chi',
          '9ol loun dialo',
          'Emchi l chi chi khour',
        ],
        durationMinutes: 3,
      },
    ];
  }

  // ============================================================================
  // EMERGENCY RESOURCES
  // ============================================================================

  private async loadCachedEmergencyResources(): Promise<EmergencyResource[]> {
    try {
      const cached = await AsyncStorage.getItem('safe_offline_emergency_resources');
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (e) {
      console.error('Failed to load cached emergency resources:', e);
    }
    return [];
  }

  private async preCacheEmergencyResources(): Promise<void> {
    const nationalResources: EmergencyResource[] = [
      {
        id: 'sos_amitie',
        name: 'SAMU / medical emergency',
        type: 'medical',
        phone: '141',
        hours: '24h',
        languages: ['french', 'arabic'],
        specialties: ['urgent_medical_guidance'],
        regions: ['national'],
        verified: true,
      },
      {
        id: 'police',
        name: 'Police/Darak',
        type: 'police',
        phone: '190',
        hours: '24h',
        languages: ['darija', 'french', 'arabic'],
        specialties: ['emergency', 'violence'],
        regions: ['national'],
        verified: true,
      },
      {
        id: 'gendarmerie',
        name: 'Gendarmerie Royale',
        type: 'police',
        phone: '177',
        hours: '24h',
        languages: ['french', 'arabic'],
        specialties: ['emergency', 'rural_areas'],
        regions: ['national'],
        verified: true,
      },
      {
        id: 'onde',
        name: 'ONDE - Child Protection',
        nameDarija: 'حماية الطفولة',
        type: 'child_protection',
        phone: '0801 000 500',
        hours: '24h',
        languages: ['darija', 'french', 'arabic'],
        specialties: ['minor_protection', 'abuse', 'neglect'],
        regions: ['national'],
        verified: true,
      },
      {
        id: 'pompiers',
        name: 'Pompiers',
        type: 'emergency',
        phone: '15',
        hours: '24h',
        languages: ['french', 'arabic'],
        specialties: ['medical_emergency', 'accident'],
        regions: ['national'],
        verified: true,
      },
    ];

    this.emergencyResources = nationalResources;
    
    try {
      await AsyncStorage.setItem(
        'safe_offline_emergency_resources',
        JSON.stringify(nationalResources)
      );
    } catch (e) {
      console.error('Failed to cache emergency resources:', e);
    }
  }

  getEmergencyResources(region?: string): EmergencyResource[] {
    if (region) {
      return this.emergencyResources.filter(
        r => r.regions.includes(region) || r.regions.includes('national')
      );
    }
    return this.emergencyResources;
  }

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  async checkConnectivity(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch('https://api.safe-app.com/health', {
        method: 'HEAD',
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      return response.ok;
    } catch {
      return false;
    }
  }

  getOfflineCapabilities(): OfflineCapability[] {
    return [
      OfflineCapability.SAFETY_PLAN,
      OfflineCapability.GROUNDING_EXERCISES,
      OfflineCapability.CRISIS_DETECTION_BASIC,
      OfflineCapability.TRUSTED_CONTACTS,
      OfflineCapability.EMERGENCY_NUMBERS,
      OfflineCapability.BREATHING_GUIDE,
      OfflineCapability.COPING_ACTIONS,
    ];
  }
}

// ============================================================================
// EMERGENCY RESOURCE TYPE
// ============================================================================

interface EmergencyResource {
  id: string;
  name: string;
  nameDarija?: string;
  type: string;
  phone: string;
  phoneAlt?: string;
  whatsapp?: string;
  website?: string;
  hours: string;
  languages: string[];
  specialties: string[];
  regions: string[];
  verified: boolean;
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const offlineCrisisEngine = new OfflineCrisisEngine();
export default offlineCrisisEngine;

// ============================================================================
// HOOK FOR REACT COMPONENTS
// ============================================================================

import { useState, useEffect } from 'react';

// NetInfo type definition (install: npm install @react-native-community/netinfo)
interface NetInfoState {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}

// Type for the NetInfo module
interface NetInfoModule {
  addEventListener: (listener: (state: NetInfoState) => void) => (() => void);
}

export function useOfflineMode() {
  const [isOffline, setIsOffline] = useState(false);
  const [offlineState, setOfflineState] = useState<OfflineState | null>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    
    try {
      // Dynamic import to avoid hard dependency
      const NetInfo: NetInfoModule = require('@react-native-community/netinfo');
      
      unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
        const offline = !state.isConnected || state.isInternetReachable === false;
        setIsOffline(offline);
        
        if (offline) {
          setOfflineState({
            isOffline: true,
            trigger: state.isConnected === false 
              ? OfflineModeTrigger.NO_INTERNET 
              : OfflineModeTrigger.API_TIMEOUT,
            since: Date.now(),
            capabilitiesAvailable: offlineCrisisEngine.getOfflineCapabilities(),
          });
        } else {
          setOfflineState(null);
        }
      });
    } catch {
      // NetInfo not available, use fallback
      setIsOffline(false);
    }

    return () => unsubscribe?.();
  }, []);

  return { isOffline, offlineState };
}
