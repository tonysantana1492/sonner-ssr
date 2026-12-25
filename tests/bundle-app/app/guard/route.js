import { toast } from 'sonner-ssr';

// The mistake people make: the browser toast in server code.
export function GET() {
  try {
    toast.success('Saved');
    return new Response('No error');
  } catch (error) {
    return new Response(error.message);
  }
}
