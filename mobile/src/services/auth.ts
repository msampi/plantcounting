import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AuthUser } from '../types/app';

const SESSION_KEY = '@plantcensus/session_v1';
const ACCOUNTS_KEY = '@plantcensus/accounts_v1';

export const DEMO_ACCOUNT: AuthUser & { password: string } = {
  nombre: 'ANA',
  apellido: 'PEREZ',
  telefono: '11111111',
  email: 'demo@gyd.com',
  empresa: 'GYD',
  password: 'demo123',
};

interface StoredAccount extends AuthUser {
  password: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toPublicUser(account: StoredAccount): AuthUser {
  return {
    nombre: account.nombre,
    apellido: account.apellido,
    telefono: account.telefono,
    email: account.email,
    empresa: account.empresa,
  };
}

async function loadAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveAccounts(accounts: StoredAccount[]): Promise<void> {
  await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function loadSession(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export async function saveSession(user: AuthUser): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function loginWithPassword(
  email: string,
  password: string,
): Promise<AuthUser | null> {
  const normalized = normalizeEmail(email);
  if (normalized === DEMO_ACCOUNT.email && password === DEMO_ACCOUNT.password) {
    const user = toPublicUser(DEMO_ACCOUNT);
    await saveSession(user);
    return user;
  }

  const accounts = await loadAccounts();
  const match = accounts.find(
    (account) => normalizeEmail(account.email) === normalized && account.password === password,
  );
  if (!match) {
    return null;
  }
  const user = toPublicUser(match);
  await saveSession(user);
  return user;
}

export async function registerAccount(
  input: StoredAccount,
): Promise<{ ok: true; user: AuthUser } | { ok: false; reason: 'exists' }> {
  const email = normalizeEmail(input.email);
  if (email === DEMO_ACCOUNT.email) {
    return { ok: false, reason: 'exists' };
  }
  const accounts = await loadAccounts();
  if (accounts.some((account) => normalizeEmail(account.email) === email)) {
    return { ok: false, reason: 'exists' };
  }

  const stored: StoredAccount = {
    ...input,
    email,
    nombre: input.nombre.trim().toUpperCase(),
    apellido: input.apellido.trim().toUpperCase(),
    empresa: input.empresa.trim().toUpperCase(),
    telefono: input.telefono.trim(),
  };
  await saveAccounts([...accounts, stored]);
  const user = toPublicUser(stored);
  await saveSession(user);
  return { ok: true, user };
}

export function profileFromAuth(user: AuthUser): { empresa: string; nombre: string; telefono: string; mail: string } {
  return {
    empresa: user.empresa,
    nombre: `${user.nombre} ${user.apellido}`.trim(),
    telefono: user.telefono,
    mail: user.email.toUpperCase(),
  };
}
