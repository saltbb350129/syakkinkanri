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
  SidebarMenuBadge,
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
import { useAuth, useCollection, useFirestore } from '@/firebase';
import { signOut } from 'firebase/auth';
import { Button } from '../ui/button';
import Logo from './logo';
import { collection, collectionGroup } from 'firebase/firestore';
import type { Borrower, Debt } from '@/lib/types';
import { useMemo } from 'react';
import { isDelinquent } from '@/lib/delinquency';
import { fromUnixTime } from 'date-fns';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'ダッシュボード' },
  { href: '/debts', icon: Landmark, label: '借金一覧' },
  { href: '/delinquency-alerts', icon: AlertTriangle, label: '延滞アラート' },
];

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

export function AppSidebar() {
  const pathname = usePathname();
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();

  const allDebtsQuery = useMemo(() => (db ? collectionGroup(db, 'debts') : null), [db]);
  const borrowersQuery = useMemo(() => db ? collection(db, 'borrowers') : null, [db]);
  
  const { data: allDebtsSnapshot } = useCollection<Debt>(allDebtsQuery);
  const { data: borrowersSnapshot } = useCollection<Borrower>(borrowersQuery);

  const borrowers = useMemo(() => {
    if (!borrowersSnapshot) return [];
    return borrowersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));
  }, [borrowersSnapshot]);

  const lastPaymentMap = useMemo(() => {
    const map = new Map<string, Date>();
    if (!allDebtsSnapshot) return map;

    allDebtsSnapshot.docs.forEach(doc => {
      const debtData = doc.data() as Debt;
       if (debtData.repayments && Array.isArray(debtData.repayments)) {
        const paidRepayments = debtData.repayments
          .filter(r => r.paid && r.date)
          .map(r => {
             if (r.date && typeof r.date.seconds === 'number') {
              return fromUnixTime(r.date.seconds);
            }
            return new Date(r.date);
          })
          .sort((a, b) => b.getTime() - a.getTime());

        if (paidRepayments.length > 0) {
          map.set(doc.id, paidRepayments[0]);
        }
      }
    });
    return map;
  }, [allDebtsSnapshot]);

  const delinquentCount = useMemo(() => {
    if (!allDebtsSnapshot) return 0;
  
    return allDebtsSnapshot.docs.filter(doc => {
      const debtData = doc.data() as Debt;
      const debtId = doc.id;
  
      if (debtData.status === '完済') {
        return false;
      }

      const lastPayment = lastPaymentMap.get(debtId);
  
      const debtWithLastPayment = {
        ...debtData,
        lastPaymentDate: lastPayment ? { toDate: () => lastPayment } : null,
      } as Debt;
  
      return isDelinquent(debtWithLastPayment);
    }).length;
  }, [allDebtsSnapshot, lastPaymentMap]);


  const handleLogout = async () => {
    await signOut(auth);
    router.push('/login');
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
                  <Link href={item.href}>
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
                  <Link href={`/borrowers/${borrower.id}`}>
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
