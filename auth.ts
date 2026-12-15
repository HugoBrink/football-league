import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { authConfig } from './auth.config';
import { z } from 'zod';
import type { User } from './app/lib/definitions';
import prisma from './app/lib/client';
import {
    emailAllowedToSignIn,
    isAdminEmail,
    resolveLinkedPlayersByEmail,
} from './app/lib/playerAuth';
import type { LinkedPlayer } from '@/types/next-auth';

async function getUser(email: string): Promise<User | undefined> {
    try {
        const user = await prisma.users.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
        });

        if (user?.email) {
            return { ...user, email: user.email } as User;
        }
        return undefined;
    } catch (error) {
        console.error('Failed to fetch user:', error);
        throw new Error('Failed to fetch user.');
    }
}

const googleProvider =
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? Google({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        })
        : null;

export const { auth, signIn, signOut, handlers } = NextAuth({
    ...authConfig,
    providers: [
        ...(googleProvider ? [googleProvider] : []),
        Credentials({
            async authorize(credentials) {
                const parsedCredentials = z
                    .object({
                        email: z.string().email(),
                        password: z.string().min(6),
                    })
                    .safeParse(credentials);

                if (!parsedCredentials.success) return null;

                const { email, password } = parsedCredentials.data;
                const dbUser = await getUser(email);
                if (!dbUser) return null;
                if (password !== dbUser.password) return null;

                return {
                    id: String(dbUser.id),
                    email: dbUser.email,
                    name: dbUser.user,
                    role: 'admin' as const,
                    linkedPlayers: [],
                };
            },
        }),
    ],
    callbacks: {
        ...authConfig.callbacks,
        async signIn({ user, account }) {
            if (account?.provider === 'credentials') return true;
            if (account?.provider === 'google') {
                const email = user.email;
                if (!email) return false;
                return emailAllowedToSignIn(email);
            }
            return true;
        },
        async jwt({ token, user, account }) {
            const email = token.email;
            if (!email) return token;

            if (user && 'role' in user && user.role) {
                token.role = user.role;
                token.linkedPlayers = user.linkedPlayers ?? [];
                return token;
            }

            if (await isAdminEmail(email)) {
                token.role = 'admin';
                token.linkedPlayers = [];
            } else if (account?.provider === 'google' || account?.provider === 'credentials' || !token.role) {
                token.role = 'player';
                token.linkedPlayers = await resolveLinkedPlayersByEmail(email);
            } else if (token.role === 'player') {
                token.linkedPlayers = await resolveLinkedPlayersByEmail(email);
            }

            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.role = (token.role as 'admin' | 'player') ?? 'player';
                session.user.linkedPlayers = (token.linkedPlayers as LinkedPlayer[] | undefined) ?? [];
            }
            return session;
        },
    },
});