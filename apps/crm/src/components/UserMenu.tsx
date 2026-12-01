import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, KeyRound, LogOut, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth/store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

export function UserMenu({ onProfile }: { onProfile?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [passwordOpen, setPasswordOpen] = useState(false);

  if (!user) return null;

  const handleLogout = () => {
    void logout().then(() => {
      toast.success("Signed out");
      navigate("/login", { replace: true });
    });
  };

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full" aria-label="Account menu">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-secondary text-xs font-bold text-primary">
              {initials(user.name)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col gap-0.5">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/banquet")}>
          <BookOpen className="mr-2 h-4 w-4" /> Banquet use case
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/real-estate")}>
          <BookOpen className="mr-2 h-4 w-4" /> Real estate use case
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate("/freedom")}>
          <BookOpen className="mr-2 h-4 w-4" /> Freedom Planner use case
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {onProfile ? (
          <DropdownMenuItem onClick={onProfile}>
            <UserRound className="mr-2 h-4 w-4" /> My profile
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
          <KeyRound className="mr-2 h-4 w-4" /> Change password
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout} className="text-danger focus:text-danger">
          <LogOut className="mr-2 h-4 w-4" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Set a new password for your account</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm idPrefix="menu" onDone={() => setPasswordOpen(false)} />
      </DialogContent>
    </Dialog>
    </>
  );
}
