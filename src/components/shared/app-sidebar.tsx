'use client';

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarSeparator,
  SidebarGroup,
  SidebarGroupLabel,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Landmark,
  AlertTriangle,
  LogOut,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { signOut } from 'firebase/auth';
import { Button } from '../ui/button';
import Logo from './logo';
import { collection, query, where, getDoc, doc } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { useMemo, useState, useEffect } from 'react';
import { isDelinquent } from '@/lib/delinquency';
import { getStorage, ref as storageRef, getDownloadURL } from 'firebase/storage';


const NeonBadge = ({ count }: { count: number }) => (
  <div
    className="absolute right-1 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-md px-1 text-xs font-bold text-white group-data-[collapsible=icon]:hidden"
    style={{
      backgroundColor: '#FF1493',
      boxShadow: '0 0 8px #FF1493, 0 0 12px #FF1493',
    }}
  >
    {count}
  </div>
);

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'ダッシュボード' },
  { href: '/debts', icon: Landmark, label: '借金一覧' },
  { href: '/delinquency-alerts', icon: AlertTriangle, label: '延滞アラート' },
];

export function AppSidebar() {
  const pathname = usePathname();
  const auth = useAuth();
  const router = useRouter();
  const { setOpenMobile } = useSidebar();
  const db = useFirestore();
  const [icon, setIcon] = useState<string | null>(null);

  useEffect(() => {
    // Firestoreが利用可能になるまで待つ
    if (!db) return;

    // ローカルストレージからキャッシュを読み込む
    const cachedIcon = localStorage.getItem('app-icon');
    if (cachedIcon) {
      try {
        const parsedIcon = JSON.parse(cachedIcon);
        if (parsedIcon) setIcon(parsedIcon);
      } catch (e) {
        console.error("Failed to parse cached icon from localStorage", e);
      }
    }

    // FirestoreまたはStorageから最新のロゴURLを取得
    const fetchLogo = async () => {
      try {
        const storage = getStorage();
        // パスを実際のファイル名に修正
        const logoPath = "app-logo.png.png"; 
        const fileRef = storageRef(storage, logoPath);
        
        const url = await getDownloadURL(fileRef);
        
        if (url) {
          setIcon(url);
          localStorage.setItem('app-icon', JSON.stringify(url));
        }

      } catch (error) {
        console.log("No custom logo found or error fetching it.", error);
        // フォールバックとしてFirestoreからも試す（任意）
        try {
            const docRef = doc(db, 'settings', 'logo');
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                const url = snap.data().url;
                setIcon(url);
                localStorage.setItem('app-icon', JSON.stringify(url));
            }
        } catch (firestoreError) {
            console.log("Could not find logo in Firestore either.", firestoreError);
        }
      }
    };

    fetchLogo();
  }, [db]); // dbを依存配列に追加


  const debtsQuery = useMemoFirebase(() => db ? query(collection(db, 'debts'), where('status', '!=', '完済')) : null, [db]);
  const borrowersQuery = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);

  const { data: debtsSnapshot } = useCollection<Debt>(debtsQuery);
  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);

  const borrowers = useMemo(() => {
    if (!borrowersSnapshot) return [];
    return borrowersSnapshot.map(doc => ({ id: doc.id, ...doc } as Borrower & { id: string }));
  }, [borrowersSnapshot]);


  const delinquentCount = useMemo(() => {
    if (!debtsSnapshot) return 0;
    return debtsSnapshot.filter(isDelinquent).length;
  }, [debtsSnapshot]);

  const handleLogout = async () => {
    if (auth) {
      await signOut(auth);
    }
    router.push('/login');
  };

  const handleLinkClick = () => {
    setOpenMobile(false);
  };


  return (
    <Sidebar variant="inset" collapsible="icon" icon={icon} setIcon={setIcon}>
      <SidebarHeader>
        <Logo icon={icon} setIcon={setIcon} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith(item.href) && item.href !== '/'}
                tooltip={{ children: item.label }}
                className={pathname.startsWith(item.href) ? 'btn-gradient' : ''}
              >
                <Link href={item.href} onClick={handleLinkClick}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
              {item.href === '/delinquency-alerts' && delinquentCount > 0 && (
                <NeonBadge count={delinquentCount} />
              )}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center">
            <Users className="mr-2" />
            <span>借り手</span>
          </SidebarGroupLabel>
          {borrowersLoading ? (
            <div className="p-2 space-y-1">
              <div className="h-7 w-full animate-pulse rounded-md bg-muted/50"></div>
              <div className="h-7 w-full animate-pulse rounded-md bg-muted/50"></div>
              <div className="h-7 w-full animate-pulse rounded-md bg-muted/50"></div>
            </div>
          ) : (
            <SidebarMenu>
              {borrowers.map((borrower) => (
                <SidebarMenuItem key={borrower.id}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === `/borrowers/${borrower.id}`}
                    tooltip={{ children: borrower.name }}
                    className={pathname === `/borrowers/${borrower.id}` ? 'btn-gradient' : ''}
                  >
                    <Link href={`/borrowers/${borrower.id}`} onClick={handleLinkClick}>
                      <span>{borrower.name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          )}
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="items-center">
        <Button onClick={handleLogout} variant="ghost" className="w-full justify-start group-data-[collapsible=icon]:justify-center">
          <LogOut className="h-4 w-4 mr-2 group-data-[collapsible=icon]:mr-0" />
          <span className="group-data-[collapsible=icon]:hidden">ログアウト</span>
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
