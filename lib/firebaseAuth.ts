import { getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import '@/lib/firebase'; // アプリの初期化

export const auth = getAuth(getApp());
