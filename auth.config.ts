import type { NextAuthConfig } from 'next-auth';
import { getToken } from 'next-auth/jwt';

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: '/login',
    error: '/login',
  },
  callbacks: {
    async redirect({ url, baseUrl }) {
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      if (new URL(url).origin === baseUrl) return url;
      return `${baseUrl}/dashboard`;
    },
    async authorized({ request }) {
      const nextUrl = request.nextUrl;
      const token = await getToken({
        req: request,
        secret: process.env.AUTH_SECRET,
        secureCookie: request.nextUrl.protocol === 'https:',
        cookieName: request.nextUrl.protocol === 'https:'
          ? '__Secure-authjs.session-token'
          : 'authjs.session-token',
      });
      const isLoggedIn = !!token;
      const isAdmin = token?.role === 'admin';

      const isCreateRoute = nextUrl.pathname.match(/^\/dashboard\/.*\/create$/);
      const isEditRoute = nextUrl.pathname.match(/^\/dashboard\/.*\/edit$/);

      if (isCreateRoute || isEditRoute) {
        if (!isLoggedIn) return false;
        if (!isAdmin) {
          return Response.redirect(new URL('/dashboard', nextUrl));
        }
        return true;
      }
      // /vote — auth na própria página (auth() no servidor); getToken no Edge falha em alguns browsers
      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;