'use client';

import { useActionState } from 'react';
import { authenticate, signInWithGoogle } from '../lib/actions';
import React, { useTransition } from 'react';

function GoogleIcon() {
    return (
        <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
    );
}

export default function LoginForm({ authError, callbackUrl }: { authError?: string; callbackUrl?: string }) {
    const voteLogin = Boolean(callbackUrl?.startsWith('/vote/'));
    const [errorMessage, formAction, isPending] = useActionState(
        authenticate,
        undefined,
    );
    const [googlePending, startGoogle] = useTransition();

    return (
        <div className="space-y-4">
            <button
                type="button"
                disabled={googlePending}
                onClick={() => startGoogle(() => signInWithGoogle(callbackUrl))}
                className="w-full flex items-center justify-center gap-3 rounded-xl border border-white/15 bg-white text-gray-800 font-semibold py-3 px-4 shadow-lg hover:bg-gray-50 transition disabled:opacity-50"
            >
                <GoogleIcon />
                {googlePending ? 'A redirecionar…' : 'Continuar com Google'}
            </button>

            <p className="text-center text-xs text-muted">
                {voteLogin
                    ? 'Obrigatório apenas se o admin associou Gmail ao teu perfil. Sem email no perfil, podes votar na página do jogo ao escolher o teu nome.'
                    : 'Jogadores: usa o Gmail que o admin associou ao teu perfil.'}
            </p>

            {!voteLogin && (
                <>
                    <div className="flex items-center gap-3">
                        <div className="flex-1 h-px bg-white/10" />
                        <span className="text-xs text-muted uppercase tracking-wider">Admin</span>
                        <div className="flex-1 h-px bg-white/10" />
                    </div>

                    <form action={formAction} className="space-y-3">
                        {callbackUrl ? <input type="hidden" name="callbackUrl" value={callbackUrl} /> : null}
                        <div className="card p-6 sm:p-8">
                            <h2 className="mb-4 text-lg font-bold">Login admin</h2>
                            <div className="w-full space-y-4">
                                <div>
                                    <label className="mb-2 block text-xs font-medium text-muted" htmlFor="email">
                                        Email
                                    </label>
                                    <input
                                        className="input-field"
                                        id="email"
                                        type="email"
                                        name="email"
                                        placeholder="admin@..."
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="mb-2 block text-xs font-medium text-muted" htmlFor="password">
                                        Password
                                    </label>
                                    <input
                                        className="input-field"
                                        id="password"
                                        type="password"
                                        name="password"
                                        placeholder="••••••••"
                                        required
                                        minLength={6}
                                    />
                                </div>
                            </div>
                            <button className="mt-6 w-full btn-primary disabled:opacity-50" aria-disabled={isPending}>
                                {isPending ? 'A entrar…' : 'Entrar'}
                            </button>
                            <div className="flex min-h-8 items-end flex-col gap-1" aria-live="polite" aria-atomic="true">
                                {authError && <p className="text-sm text-red-400">{authError}</p>}
                                {errorMessage && <p className="text-sm text-red-400">{errorMessage}</p>}
                            </div>
                        </div>
                    </form>
                </>
            )}

            {voteLogin && authError && <p className="text-sm text-red-400 text-center">{authError}</p>}
        </div>
    );
}