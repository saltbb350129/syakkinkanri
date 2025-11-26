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
  Users,
  Landmark,
  AlertTriangle,
  Settings,
  Wallet,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { borrowers } from '@/lib/data';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'ダッシュボード' },
  { href: '/loans', icon: Landmark, label: 'ローン一覧' },
  { href: '/delinquency-alerts', icon: AlertTriangle, label: '延滞アラート' },
  { href: '/settings', icon: Settings, label: '設定' },
];

export function AppSidebar() {
  const pathname = usePathname();
  const userAvatar = PlaceHolderImages.find(img => img.id === 'user-avatar');

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="items-center justify-center text-center">
        <Wallet
          className="size-8 text-primary group-data-[collapsible=icon]:size-6 transition-all"
          strokeWidth={1.5}
        />
        <h1 className="font-semibold text-lg text-primary group-data-[collapsible=icon]:hidden">
          貸管理
        </h1>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <Link href={item.href} legacyBehavior passHref>
                <SidebarMenuButton
                  isActive={pathname.startsWith(item.href)}
                  tooltip={{ children: item.label }}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </SidebarMenuButton>
              </Link>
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
          {borrowers.map((borrower) => (
            <SidebarMenuItem key={borrower.id}>
              <Link href={`/borrowers/${borrower.id}`} legacyBehavior passHref>
                <SidebarMenuButton
                  isActive={pathname === `/borrowers/${borrower.id}`}
                  tooltip={{ children: borrower.name }}
                >
                  <User />
                  <span>{borrower.name}</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter className="items-center">
        <div className="flex items-center gap-2 w-full p-2">
            <Avatar className="h-8 w-8">
              {userAvatar && <AvatarImage src={userAvatar.imageUrl} alt={userAvatar.description} data-ai-hint={userAvatar.imageHint} />}
              <AvatarFallback>KK</AvatarFallback>
            </Avatar>
            <div className="flex flex-col group-data-[collapsible=icon]:hidden">
                <span className="text-sm font-semibold">ユーザー</span>
                <span className="text-xs text-muted-foreground">user@email.com</span>
            </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
