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
} from '@/components/ui/sidebar';
import {
  LayoutDashboard,
  Landmark,
  AlertTriangle,
  Settings,
  User,
  LogOut,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useCollection, useFirestore, useFirebaseApp, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Borrower } from '@/lib/types';
import { signOut } from 'firebase/auth';
import { Button } from '../ui/button';
import { useState, useEffect } from 'react';
import { getStorage, ref, getDownloadURL } from 'firebase/storage';
import { Skeleton } from '../ui/skeleton';
import Image from 'next/image';


const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'ダッシュボード' },
  { href: '/debts', icon: Landmark, label: '借金一覧' },
  { href: '/delinquency-alerts', icon: AlertTriangle, label: '延滞アラート' },
  { href: '/settings', icon: Settings, label: '設定' },
];

export function AppSidebar() {
  const pathname = usePathname();
  const auth = useAuth();
  const db = useFirestore();
  const app = useFirebaseApp();
  const router = useRouter();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // This effect should only run on the client side
    if (typeof window === 'undefined' || !app) {
      setLoading(false);
      return;
    }

    const fetchLogo = async () => {
      setLoading(true);
      try {
        const cachedUrl = localStorage.getItem('fixedLogoUrl');
        if (cachedUrl) {
          setLogoUrl(cachedUrl);
        }

        const storage = getStorage(app);
        const logoRef = ref(storage, 'logos/app-logo.png');
        const url = await getDownloadURL(logoRef);
        setLogoUrl(url);
        localStorage.setItem('fixedLogoUrl', url);
      } catch (error) {
        console.error("ロゴ取得失敗:", error);
        // If fetching fails, we might still have a cached URL
        if (!localStorage.getItem('fixedLogoUrl')) {
          setLogoUrl(null); // Clear logo if fetch fails and no cache
        }
      } finally {
        setLoading(false);
      }
    };

    fetchLogo();
  }, [app]); // Rerun effect if the app instance changes

  const borrowersCollection = useMemoFirebase(() => collection(db, 'borrowers'), [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="items-center justify-center text-center">
        <div className="flex items-center justify-center rounded-md size-8 group-data-[collapsible=icon]:size-6 transition-all">
          {loading ? (
            <Skeleton className="h-8 w-8 rounded-full" />
          ) : logoUrl ? (
            <Image
              id="logo-icon"
              src={logoUrl}
              alt="アプリロゴ"
              width={32}
              height={32}
              className="rounded-md object-cover"
            />
          ) : (
            <div className="flex items-center justify-center bg-purple-200 rounded-md size-8 group-data-[collapsible=icon]:size-6 transition-all">
              <span className="text-lg font-bold text-purple-800 group-data-[collapsible=icon]:text-sm">W</span>
            </div>
          )}
        </div>
        <h1 className="font-semibold text-lg text-primary group-data-[collapsible=icon]:hidden">
          借金管理
        </h1>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname.startsWith(item.href)}
                  tooltip={{ children: item.label }}
                  className={pathname.startsWith(item.href) ? 'btn-gradient' : ''}
                >
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <SidebarSeparator />
        <SidebarMenu>
            <SidebarMenuItem>
                 <span className="p-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
                    借り手
                </span>
            </SidebarMenuItem>
            <SidebarMenuItem>
                 <SidebarMenuButton
                  asChild
                  isActive={pathname === '/borrowers'}
                  tooltip={{ children: "借り手一覧" }}
                  className={pathname === '/borrowers' ? 'btn-gradient' : ''}
                >
                  <Link href="/borrowers">
                    <Users />
                    <span>借り手一覧</span>
                  </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
          {borrowers?.map((borrower) => (
            <SidebarMenuItem key={borrower.id}>
              <SidebarMenuButton
                  asChild
                  isActive={pathname === `/borrowers/${borrower.id}`}
                  tooltip={{ children: borrower.name }}
                  className={pathname === `/borrowers/${borrower.id}` ? 'btn-gradient' : ''}
                >
                  <Link href={`/borrowers/${borrower.id}`}>
                    <User />
                    <span>{borrower.name}</span>
                  </Link>
                </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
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
