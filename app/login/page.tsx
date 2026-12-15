import LoginForm from '../ui/login-form';
import React from 'react';

const ERROR_MESSAGES: Record<string, string> = {
    AccessDenied:
        'Este Gmail não está autorizado. Pede ao admin para associar o teu email no perfil de jogador.',
    OAuthSignin: 'Não foi possível iniciar sessão com Google. Tenta outra vez.',
    OAuthCallback: 'Erro ao voltar do Google. Tenta outra vez.',
    Configuration: 'Login Google não está configurado no servidor (contacta o admin).',
};

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
    const { error, callbackUrl } = await searchParams;
    const authError = error ? ERROR_MESSAGES[error] ?? 'Não foi possível entrar.' : undefined;

    return (
        <main className="flex min-h-screen items-center justify-center p-4">
            <div className="relative mx-auto w-full max-w-[420px]">
                <div className="mb-6 text-center">
                    <h1 className="text-2xl font-bold tracking-tight">Grupeta do Futebol</h1>
                    <p className="text-sm text-muted mt-1">Entra com o teu Gmail ou como admin</p>
                </div>
                <LoginForm authError={authError} callbackUrl={callbackUrl} />
            </div>
        </main>
    );
}