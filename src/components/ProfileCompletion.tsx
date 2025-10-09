import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { User, Briefcase, Award, Save, CheckCircle2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function ProfileCompletion() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    bio: '',
    department: '',
    years_experience: '',
  });
  const [skills, setSkills] = useState<any[]>([]);
  const [userSkills, setUserSkills] = useState<any[]>([]);
  const [selectedSkill, setSelectedSkill] = useState('');
  const [proficiency, setProficiency] = useState('3');

  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || '',
        bio: (profile as any).bio || '',
        department: (profile as any).department || '',
        years_experience: (profile as any).years_experience?.toString() || '',
      });
    }
    fetchSkills();
    fetchUserSkills();
  }, [profile]);

  const fetchSkills = async () => {
    const { data } = await supabase.from('skills').select('*').order('name');
    setSkills(data || []);
  };

  const fetchUserSkills = async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('user_skills')
      .select('*, skills(*)')
      .eq('user_id', profile.id);
    setUserSkills(data || []);
  };

  const calculateCompleteness = () => {
    let completed = 0;
    const total = 5;
    
    if (formData.full_name) completed++;
    if (formData.bio) completed++;
    if (formData.department) completed++;
    if (formData.years_experience) completed++;
    if (userSkills.length > 0) completed++;
    
    return Math.round((completed / total) * 100);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: formData.full_name,
          bio: formData.bio,
          department: formData.department,
          years_experience: formData.years_experience ? parseFloat(formData.years_experience) : null,
        })
        .eq('id', profile.id);

      if (error) throw error;

      await refreshProfile();
      toast({
        title: 'Profile Updated',
        description: 'Your profile has been updated successfully',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const addSkill = async () => {
    if (!profile || !selectedSkill) return;

    try {
      const { error } = await supabase.from('user_skills').insert({
        user_id: profile.id,
        skill_id: selectedSkill,
        proficiency: parseInt(proficiency),
        years_experience: 0,
      });

      if (error) throw error;

      toast({ title: 'Skill Added' });
      setSelectedSkill('');
      setProficiency('3');
      fetchUserSkills();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message,
      });
    }
  };

  const removeSkill = async (skillId: string) => {
    try {
      const { error } = await supabase
        .from('user_skills')
        .delete()
        .eq('id', skillId);

      if (error) throw error;
      fetchUserSkills();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message,
      });
    }
  };

  const completeness = calculateCompleteness();

  return (
    <Card className="shadow-elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Complete Your Profile
            </CardTitle>
            <CardDescription>
              Help AI make better task recommendations
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Progress value={completeness} className="w-24" />
            <span className="text-sm font-medium">{completeness}%</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name</Label>
            <Input
              id="full_name"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              placeholder="John Doe"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="department">Department</Label>
            <Input
              id="department"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
              placeholder="Engineering, Marketing, etc."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="years_experience">Years of Experience</Label>
            <Input
              id="years_experience"
              type="number"
              step="0.5"
              value={formData.years_experience}
              onChange={(e) => setFormData({ ...formData, years_experience: e.target.value })}
              placeholder="5"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              placeholder="Tell us about yourself..."
              rows={4}
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full bg-gradient-primary">
            <Save className="mr-2 h-4 w-4" />
            Save Profile
          </Button>
        </form>

        <div className="pt-6 border-t space-y-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-secondary" />
            <h4 className="font-semibold">Your Skills</h4>
          </div>

          {userSkills.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {userSkills.map((us) => (
                <Badge
                  key={us.id}
                  variant="secondary"
                  className="px-3 py-1 cursor-pointer hover:bg-destructive hover:text-destructive-foreground transition-colors"
                  onClick={() => removeSkill(us.id)}
                >
                  {us.skills?.name} ({us.proficiency}/5)
                </Badge>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <Select value={selectedSkill} onValueChange={setSelectedSkill}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select skill" />
              </SelectTrigger>
              <SelectContent>
                {skills
                  .filter((s) => !userSkills.find((us) => us.skill_id === s.id))
                  .map((skill) => (
                    <SelectItem key={skill.id} value={skill.id}>
                      {skill.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>

            <Select value={proficiency} onValueChange={setProficiency}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5].map((level) => (
                  <SelectItem key={level} value={level.toString()}>
                    {level}/5
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button onClick={addSkill} disabled={!selectedSkill}>
              Add
            </Button>
          </div>
        </div>

        {completeness === 100 && (
          <div className="p-4 rounded-lg bg-gradient-success text-white flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5" />
            <div>
              <p className="font-semibold">Profile Complete!</p>
              <p className="text-sm opacity-90">
                AI can now make accurate task recommendations for you
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}