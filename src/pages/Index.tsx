import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { BrainCircuit, Zap, Users, TrendingUp, Target, ShieldCheck, BarChart3 } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute top-4 right-4 z-10">
          <ThemeToggle />
        </div>
        
        <div className="absolute inset-0 bg-gradient-primary opacity-10" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(120,119,198,0.15),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(236,72,153,0.15),transparent_50%)]" />
        
        <div className="container relative mx-auto px-4 py-24">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            <div className="flex justify-center mb-8 animate-fade-in">
              <div className="p-6 bg-gradient-primary rounded-3xl shadow-glow">
                <BrainCircuit className="h-20 w-20 text-white" />
              </div>
            </div>
            
            <h1 className="text-6xl md:text-7xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent animate-fade-in">
              AI-Powered Resource Utilization
            </h1>
            
            <p className="text-2xl text-muted-foreground max-w-3xl mx-auto animate-fade-in">
              Transform your project management with intelligent effort forecasting, 
              skill-based allocation, and predictive risk detection
            </p>

            <div className="flex gap-4 justify-center pt-8 animate-fade-in">
              <Button 
                size="lg" 
                onClick={() => navigate('/auth')}
                className="bg-gradient-primary hover:opacity-90 text-white font-semibold px-10 py-6 text-lg shadow-glow"
              >
                Get Started Free
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={() => navigate('/auth')}
                className="font-semibold px-10 py-6 text-lg"
              >
                Learn More
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-8 pt-16 max-w-2xl mx-auto">
              <div className="text-center">
                <div className="text-4xl font-bold text-primary">95%</div>
                <div className="text-sm text-muted-foreground mt-2">Accuracy</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-secondary">50%</div>
                <div className="text-sm text-muted-foreground mt-2">Time Saved</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold text-accent">24/7</div>
                <div className="text-sm text-muted-foreground mt-2">Monitoring</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-card">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">Powered by Advanced AI</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Leverage cutting-edge machine learning for smarter project decisions
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            <div className="group bg-background rounded-2xl p-8 shadow-elevated hover:shadow-glow transition-all duration-300 border border-border hover:border-primary/50">
              <div className="p-4 bg-gradient-primary rounded-xl w-fit mb-6 group-hover:scale-110 transition-transform">
                <Zap className="h-10 w-10 text-white" />
              </div>
              <h3 className="font-bold text-2xl mb-4">Effort Forecasting</h3>
              <p className="text-muted-foreground leading-relaxed">
                AI analyzes historical data and task complexity to predict accurate completion times, 
                helping you set realistic deadlines and manage expectations.
              </p>
            </div>

            <div className="group bg-background rounded-2xl p-8 shadow-elevated hover:shadow-glow transition-all duration-300 border border-border hover:border-secondary/50">
              <div className="p-4 bg-gradient-secondary rounded-xl w-fit mb-6 group-hover:scale-110 transition-transform">
                <Users className="h-10 w-10 text-white" />
              </div>
              <h3 className="font-bold text-2xl mb-4">Smart Allocation</h3>
              <p className="text-muted-foreground leading-relaxed">
                Match tasks to team members based on skills, availability, and workload. 
                Prevent burnout and optimize productivity with intelligent assignments.
              </p>
            </div>

            <div className="group bg-background rounded-2xl p-8 shadow-elevated hover:shadow-glow transition-all duration-300 border border-border hover:border-accent/50">
              <div className="p-4 bg-gradient-accent rounded-xl w-fit mb-6 group-hover:scale-110 transition-transform">
                <TrendingUp className="h-10 w-10 text-white" />
              </div>
              <h3 className="font-bold text-2xl mb-4">Risk Detection</h3>
              <p className="text-muted-foreground leading-relaxed">
                Early warning system identifies potential delays and bottlenecks before they impact 
                your project, allowing proactive intervention.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid md:grid-cols-2 gap-16 items-center">
              <div className="space-y-8">
                <h2 className="text-5xl font-bold">
                  Why Choose Our Platform?
                </h2>
                <p className="text-xl text-muted-foreground">
                  Built for modern IT teams who demand precision, efficiency, and scalability.
                </p>

                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className="p-3 bg-primary/10 rounded-lg h-fit">
                      <Target className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-2">Precision Planning</h4>
                      <p className="text-muted-foreground">
                        Data-driven insights ensure your resources are allocated optimally
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="p-3 bg-secondary/10 rounded-lg h-fit">
                      <ShieldCheck className="h-6 w-6 text-secondary" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-2">Secure & Reliable</h4>
                      <p className="text-muted-foreground">
                        Enterprise-grade security with role-based access control
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="p-3 bg-accent/10 rounded-lg h-fit">
                      <BarChart3 className="h-6 w-6 text-accent" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-lg mb-2">Real-Time Analytics</h4>
                      <p className="text-muted-foreground">
                        Track progress, identify bottlenecks, and make informed decisions instantly
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative">
                <div className="absolute inset-0 bg-gradient-primary opacity-20 blur-3xl" />
                <div className="relative bg-card rounded-2xl p-8 shadow-elevated border border-border">
                  <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 bg-background rounded-lg">
                      <span className="font-semibold">Task Completion Rate</span>
                      <span className="text-2xl font-bold text-primary">+34%</span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-background rounded-lg">
                      <span className="font-semibold">Resource Efficiency</span>
                      <span className="text-2xl font-bold text-secondary">+45%</span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-background rounded-lg">
                      <span className="font-semibold">On-Time Delivery</span>
                      <span className="text-2xl font-bold text-accent">+28%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.1),transparent_70%)]" />
        <div className="container relative mx-auto px-4 text-center">
          <div className="max-w-3xl mx-auto space-y-8">
            <h2 className="text-5xl font-bold text-white">
              Ready to Transform Your Workflow?
            </h2>
            <p className="text-xl text-white/90">
              Join teams worldwide using AI to optimize their resource management
            </p>
            <Button 
              size="lg"
              onClick={() => navigate('/auth')}
              className="bg-white text-primary hover:bg-white/90 font-semibold px-12 py-6 text-lg shadow-glow"
            >
              Start Your Free Trial
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-card border-t">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>&copy; 2025 AI Resource Forecasting. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
