import { proxyAuthPost } from '@/lib/server/authApiProxy';

export async function POST(request) {
  return proxyAuthPost(request, 'forgot-password');
}
