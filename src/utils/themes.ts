import type { ThemeId } from '../shared/types';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatches: {
    canvas: string;
    surface: string;
    ink: string;
    accent: string;
    peer: string;
  };
}

export const BOARD_THEMES: ThemeOption[] = [
  {
    id: 'paper',
    name: '宣纸墨韵',
    subtitle: '米白纸面 · 深墨靛蓝',
    isDark: false,
    swatches: {
      canvas: '#F7F3EA',
      surface: '#FFFDF8',
      ink: '#1F2320',
      accent: '#2B4C7E',
      peer: '#F1ECE0',
    },
  },
  {
    id: 'celadon',
    name: '青瓷素雅',
    subtitle: '淡青瓷底 · 深黛竹青',
    isDark: false,
    swatches: {
      canvas: '#EEF3F0',
      surface: '#F9FCFA',
      ink: '#1A2B26',
      accent: '#256158',
      peer: '#E7F0EB',
    },
  },
  {
    id: 'wheat',
    name: '暖麦护眼',
    subtitle: '柔和麦黄 · 低光久看',
    isDark: false,
    swatches: {
      canvas: '#EFE5CE',
      surface: '#F8F1E1',
      ink: '#2E2419',
      accent: '#7A4E22',
      peer: '#EEE2CA',
    },
  },
  {
    id: 'pure',
    name: '极简素白',
    subtitle: '纯净白底 · 利落钴蓝',
    isDark: false,
    swatches: {
      canvas: '#F5F6F8',
      surface: '#FFFFFF',
      ink: '#181A1F',
      accent: '#1D4ED8',
      peer: '#F1F5FA',
    },
  },
  {
    id: 'night',
    name: '松烟暗夜',
    subtitle: '深炭松烟 · 夜间专注',
    isDark: true,
    swatches: {
      canvas: '#14171A',
      surface: '#1D2126',
      ink: '#ECEAE4',
      accent: '#7FA4D6',
      peer: '#242A32',
    },
  },
];
