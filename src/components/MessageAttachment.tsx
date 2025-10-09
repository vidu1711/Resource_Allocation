import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Paperclip, Image, File, X, Loader2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface Attachment {
  type: 'image' | 'file';
  url: string;
  name: string;
  size?: number;
}

interface MessageAttachmentProps {
  onAttachmentSelect: (attachment: Attachment) => void;
}

export function MessageAttachment({ onAttachmentSelect }: MessageAttachmentProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const uploadFile = async (file: File, type: 'image' | 'file') => {
    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const bucket = type === 'image' ? 'chat-images' : 'chat-files';
      
      // Note: You'll need to create these buckets in Supabase Storage
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(fileName, file);

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

      onAttachmentSelect({
        type,
        url: publicUrl,
        name: file.name,
        size: file.size,
      });

      setIsOpen(false);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Upload failed',
        description: error.message,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file, 'image');
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file, 'file');
  };

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" type="button" disabled={uploading}>
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-48">
          <div className="flex flex-col gap-2">
            <Button
              variant="ghost"
              className="justify-start"
              onClick={() => imageInputRef.current?.click()}
            >
              <Image className="mr-2 h-4 w-4" />
              Image
            </Button>
            <Button
              variant="ghost"
              className="justify-start"
              onClick={() => fileInputRef.current?.click()}
            >
              <File className="mr-2 h-4 w-4" />
              File
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageSelect}
      />
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileSelect}
      />
    </>
  );
}

interface AttachmentDisplayProps {
  attachment: Attachment;
  onRemove?: () => void;
}

export function AttachmentDisplay({ attachment, onRemove }: AttachmentDisplayProps) {
  return (
    <div className="relative inline-block max-w-xs rounded-lg overflow-hidden bg-muted p-2">
      {attachment.type === 'image' ? (
        <img src={attachment.url} alt={attachment.name} className="max-w-full h-auto rounded" />
      ) : (
        <div className="flex items-center gap-2">
          <File className="h-6 w-6" />
          <div className="flex-1 min-w-0">
            <p className="text-sm truncate">{attachment.name}</p>
            {attachment.size && (
              <p className="text-xs text-muted-foreground">
                {(attachment.size / 1024).toFixed(2)} KB
              </p>
            )}
          </div>
        </div>
      )}
      {onRemove && (
        <Button
          variant="destructive"
          size="sm"
          className="absolute top-1 right-1 h-6 w-6 p-0"
          onClick={onRemove}
        >
          <X className="h-3 w-3" />
        </Button>
      )}
    </div>
  );
}
