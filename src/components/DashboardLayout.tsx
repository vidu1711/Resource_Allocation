import { ReactNode, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { LogOut, LayoutDashboard, Home, Users, FolderKanban, Settings, User, BarChart3, MessageSquare, Upload, CheckSquare, Menu, AlertTriangle } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: ReactNode;
  title: string;
}

export function DashboardLayout({ children, title }: DashboardLayoutProps) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const getDashboardPath = () => {
    switch (profile?.role) {
      case 'admin': return '/admin';
      case 'manager': return '/manager';
      case 'team_lead': return '/team-lead';
      case 'team_member': return '/team-member';
      default: return '/dashboard';
    }
  };

  const navItems = [
    { icon: Home, label: 'Dashboard', path: getDashboardPath() },
    { icon: Users, label: 'Teams', path: '/teams' },
    { icon: FolderKanban, label: 'Projects', path: '/projects' },
    { icon: CheckSquare, label: 'Tasks', path: '/tasks' },
    { icon: MessageSquare, label: 'Chat', path: '/chat' },
    { icon: BarChart3, label: 'Analytics', path: '/analytics' },
    ...(profile?.role === 'admin' || profile?.role === 'manager' || profile?.role === 'team_lead'
      ? [{ icon: AlertTriangle, label: 'Risk & What-If', path: '/risk' }]
      : []),
    ...(profile?.role === 'admin' || profile?.role === 'manager' 
      ? [{ icon: Upload, label: 'Bulk Import', path: '/bulk-import' }] 
      : []),
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'manager': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'team_lead': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      case 'team_member': return 'bg-green-500/10 text-green-500 border-green-500/20';
      default: return '';
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header with Navigation */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-4 md:gap-8">
            <div className="flex items-center gap-2">
              <div className="relative">
                <LayoutDashboard className="h-6 w-6 text-primary" />
                <CheckSquare className="h-3 w-3 text-primary absolute -bottom-0.5 -right-0.5" />
              </div>
              <h1 className="text-lg md:text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                ProjectHub Pro
              </h1>
            </div>
            
            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isDashboardActive = item.label === 'Dashboard' && 
                  ['/admin', '/manager', '/team-lead', '/team-member', '/dashboard'].includes(location.pathname);
                const isActive = isDashboardActive || location.pathname === item.path;
                
                return (
                  <Button
                    key={item.path}
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(item.path)}
                    className={cn(
                      "gap-2",
                      isActive && "bg-primary/10 text-primary"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <ThemeToggle />
            
            {/* Mobile Menu */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild className="md:hidden">
                <Button variant="ghost" size="icon">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] sm:w-[350px] bg-background/95 backdrop-blur-sm">
                <SheetHeader>
                  <SheetTitle className="text-left">Menu</SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-2 mt-6">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isDashboardActive = item.label === 'Dashboard' && 
                      ['/admin', '/manager', '/team-lead', '/team-member', '/dashboard'].includes(location.pathname);
                    const isActive = isDashboardActive || location.pathname === item.path;
                    
                    return (
                      <Button
                        key={item.path}
                        variant="ghost"
                        onClick={() => {
                          navigate(item.path);
                          setMobileMenuOpen(false);
                        }}
                        className={cn(
                          "justify-start gap-3",
                          isActive && "bg-primary/10 text-primary"
                        )}
                      >
                        <Icon className="h-5 w-5" />
                        {item.label}
                      </Button>
                    );
                  })}
                  
                  <div className="border-t my-4" />
                  
                  <Button
                    variant="ghost"
                    onClick={() => {
                      navigate('/profile');
                      setMobileMenuOpen(false);
                    }}
                    className="justify-start gap-3"
                  >
                    <User className="h-5 w-5" />
                    Profile
                  </Button>
                  
                  <Button
                    variant="ghost"
                    onClick={() => {
                      navigate('/settings');
                      setMobileMenuOpen(false);
                    }}
                    className="justify-start gap-3"
                  >
                    <Settings className="h-5 w-5" />
                    Settings
                  </Button>
                  
                  <Button
                    variant="ghost"
                    onClick={() => {
                      handleSignOut();
                      setMobileMenuOpen(false);
                    }}
                    className="justify-start gap-3 text-destructive"
                  >
                    <LogOut className="h-5 w-5" />
                    Log out
                  </Button>
                  
                  <div className="border-t my-4" />
                  
                  <div className="px-4 py-2">
                    <p className="text-sm font-medium">{profile?.full_name}</p>
                    <p className="text-xs text-muted-foreground">{profile?.email}</p>
                    <Badge 
                      variant="secondary" 
                      className={`w-fit mt-2 ${getRoleBadgeColor(profile?.role || '')}`}
                    >
                      {profile?.role}
                    </Badge>
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
            
            {/* Desktop User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild className="hidden md:flex">
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar>
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {profile?.full_name ? getInitials(profile.full_name) : 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 z-50 bg-background" align="end">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{profile?.full_name}</p>
                    <p className="text-xs text-muted-foreground">{profile?.email}</p>
                    <Badge 
                      variant="secondary" 
                      className={`w-fit mt-1 ${getRoleBadgeColor(profile?.role || '')}`}
                    >
                      {profile?.role}
                    </Badge>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/profile')}>
                  <User className="h-4 w-4 mr-2" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/settings')}>
                  <Settings className="h-4 w-4 mr-2" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                  <LogOut className="h-4 w-4 mr-2" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="container px-4 py-8">{children}</main>
    </div>
  );
}
