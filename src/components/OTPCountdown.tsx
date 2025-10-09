import { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

interface OTPCountdownProps {
  expiresAt: string;
}

export function OTPCountdown({ expiresAt }: OTPCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const expiry = new Date(expiresAt).getTime();
      const diff = Math.max(0, expiry - now);
      return Math.floor(diff / 1000);
    };

    setTimeLeft(calculateTimeLeft());

    const interval = setInterval(() => {
      const newTimeLeft = calculateTimeLeft();
      setTimeLeft(newTimeLeft);
      
      if (newTimeLeft <= 0) {
        clearInterval(interval);
      }
    }, 100); // Update every 100ms for smooth countdown

    return () => clearInterval(interval);
  }, [expiresAt]);

  const formatTime = (seconds: number) => {
    if (seconds <= 0) return 'Expired';
    return `${seconds}s`;
  };

  return (
    <div className={`flex items-center gap-1 text-xs ${timeLeft <= 5 ? 'text-destructive' : 'text-white/70'}`}>
      <Clock className="h-3 w-3" />
      <span className="font-mono font-bold">{formatTime(timeLeft)}</span>
    </div>
  );
}
