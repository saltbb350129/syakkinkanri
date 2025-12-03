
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
import { collection, query, where } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { useMemo } from 'react';
import { isDelinquent } from '@/lib/delinquency';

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
  const router = useRouter();
  const { setOpenMobile } = useSidebar(); 

  const debtsQuery = useMemoFirebase(() => db ? query(collection(db, 'debts'), where('status', '!=', '完済')) : null, [db]);
  const { data: debtsSnapshot } = useCollection<Debt>(debtsQuery);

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
