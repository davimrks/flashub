import privacySource from '@/content/politica-de-privacidade.md?raw';
import termsSource from '@/content/termos-de-uso.md?raw';
import { readLegal } from '@/lib/legal-document';

export const privacy = readLegal(privacySource);
export const terms = readLegal(termsSource);
