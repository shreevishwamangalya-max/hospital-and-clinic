import type { Notice } from '@/types';

export const notices: Notice[] = [
  {
    id: 'n1',
    text: 'Welcome to our new official website! You can now book appointments online, explore our treatments, and connect with us instantly.',
    active: true,
    created_at: new Date().toISOString(),
  },
];
