import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { BrainCircuit, Zap, Users, TrendingUp } from 'lucide-react';

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-primary">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center space-y-8">
          <div className="flex justify-center">
            <div className="p-4 bg-white/10 backdrop-blur rounded-2xl">
              <BrainCircuit className="h-16 w-16 text-white" />
            </div>
          </div>
          
          <h1 className="text-5xl font-bold text-white">
            AI-Powered Resource Utilization
          </h1>
          <p className="text-xl text-white/90 max-w-2xl mx-auto">
            Intelligent effort forecasting and resource allocation for IT project management
          </p>

          <div className="flex gap-4 justify-center pt-4">
            <Button 
              size="lg" 
              onClick={() => navigate('/auth')}
              className="bg-white text-primary hover:bg-white/90 font-semibold px-8"
            >
              Get Started
            </Button>
          </div>

          <div className="grid md:grid-cols-3 gap-8 pt-16 max-w-4xl mx-auto">
            <div className="bg-white/10 backdrop-blur rounded-xl p-6 text-white">
              <Zap className="h-10 w-10 mb-4 mx-auto" />
              <h3 className="font-semibold text-lg mb-2">Effort Forecasting</h3>
              <p className="text-sm text-white/80">AI predicts task duration for realistic timelines</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-6 text-white">
              <Users className="h-10 w-10 mb-4 mx-auto" />
              <h3 className="font-semibold text-lg mb-2">Resource Allocation</h3>
              <p className="text-sm text-white/80">Skill-based task assignments prevent overload</p>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-6 text-white">
              <TrendingUp className="h-10 w-10 mb-4 mx-auto" />
              <h3 className="font-semibold text-lg mb-2">Risk Detection</h3>
              <p className="text-sm text-white/80">Early alerts for delays and bottlenecks</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
