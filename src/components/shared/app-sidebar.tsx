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
import { useAuth, useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, doc, getDoc } from 'firebase/firestore';
import type { Borrower } from '@/lib/types';
import { signOut } from 'firebase/auth';
import { Button } from '../ui/button';
import { useEffect, useState } from 'react';
import { Logo } from './logo';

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
  const router = useRouter();
  const [icon, setIcon] = useState<string | null>(null);
  
  useEffect(() => {
    async function fetchIcon() {
      // 1. Check localStorage first
      const cachedIcon = localStorage.getItem('app-icon');
      if (cachedIcon && cachedIcon !== 'null') {
        setIcon(JSON.parse(cachedIcon));
        return;
      }

      // 2. Fetch from Firestore
      try {
        if (!db) return;
        const settingsDocRef = doc(db, 'settings', 'logo');
        const docSnap = await getDoc(settingsDocRef);
        if (docSnap.exists()) {
          const downloadURL = docSnap.data().url;
          setIcon(downloadURL);
          localStorage.setItem('app-icon', JSON.stringify(downloadURL));
        } else {
          localStorage.setItem('app-icon', 'null'); // Cache that it does not exist
        }
      } catch (error) {
        console.error("Error fetching logo from Firestore:", error);
      }
    }

    if(db) fetchIcon();
  }, [db]);


  const borrowersCollection = useMemoFirebase(() => db ? collection(db, 'borrowers') : null, [db]);
  const { data: borrowers } = useCollection<Borrower>(borrowersCollection);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
  };

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
          <Logo icon={icon} setIcon={setIcon} />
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
