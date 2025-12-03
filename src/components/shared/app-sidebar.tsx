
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
  useSidebar, // <<< インポート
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
import { useAuth, useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { signOut } from 'firebase/auth';
import { Button } from '../ui/button';
import Logo from './logo';
import { collection, getDocs, collectionGroup, query, where } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { useMemo, useState, useEffect } from 'react';
import { isDelinquent } from '@/lib/delinquency';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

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
  const db = useFirestore();
  const { user } = useUser();
  const router = useRouter();
  const { setOpenMobile } = useSidebar(); // <<< サイドバーの状態を管理するフック

  const [delinquentCount, setDelinquentCount] = useState(0);

  const borrowersQuery = useMemoFirebase(() => db && user ? collection(db, 'users', user.uid, 'borrowers') : null, [db, user]);
  const { data: borrowersSnapshot, isLoading: borrowersLoading } = useCollection<Borrower>(borrowersQuery);

  const borrowers = useMemo(() => {
    if (!user || !borrowersSnapshot) return []; // ユーザーがいない場合は空配列を返す
    return borrowersSnapshot.map(doc => ({
      id: doc.id,
      ...doc,
    }));
  }, [borrowersSnapshot, user]);


  useEffect(() => {
    if (!db || !user) {
        setDelinquentCount(0);
        return;
    };

    const fetchDelinquentCount = () => {
      const debtsQuery = query(collectionGroup(db, 'debts'), where('userId', '==', user.uid));
      
      getDocs(debtsQuery).then(debtsSnapshot => {
        let count = 0;
        debtsSnapshot.forEach(debtDoc => {
          const debtData = debtDoc.data() as Debt;
          if (debtData.status !== '完済' && isDelinquent(debtData)) {
            count++;
          }
        });
        setDelinquentCount(count);
      }).catch(error => {
        console.error("Sidebar delinquent count fetching failed:", error);
        const permissionError = new FirestorePermissionError({
            path: `debts`,
            operation: 'list',
        });
        errorEmitter.emit('permission-error', permissionError);
      });
    };

    fetchDelinquentCount();
  }, [db, user]);


  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
  };

  const handleLinkClick = () => {
    setOpenMobile(false); // <<< モバイル表示時にサイドバーを閉じる
  };


  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
          <Logo />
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
          <SidebarMenu>
            {borrowers?.map((borrower) => (
              <SidebarMenuItem key={borrower.id}>
                <SidebarMenuButton
                  asChild
                  size="sm"
                  isActive={pathname === `/borrowers/${borrower.id}`}
                  className={pathname === `/borrowers/${borrower.id}` ? 'btn-gradient' : ''}
                  tooltip={{ children: borrower.name }}
                >
                  <Link href={`/borrowers/${borrower.id}`} onClick={handleLinkClick}>
                    <span className="truncate">{borrower.name}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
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
