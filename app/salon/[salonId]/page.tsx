import { redirect } from 'next/navigation';

// 1店舗専用になったため、以前の店舗詳細URLはTOPへ移す
export default function SalonPage() {
  redirect('/');
}
