/* Born, Not Made, light version: a closed elastic line with a film across it (Euler Plateau problem with weight, floor, twist and a bead).
   Line: discrete elastic rod after Bergou et al. 2008 (centre line moves, twist is quasistatic). Film: constant tension s (a liquid film) on a triangle mesh. Units m, kg, s, N. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define NN 96            /* points on the line */
#define RG 10            /* rings of the film between line and centre */
#define NV (NN*RG+1)     /* 0..NN-1 is the line; then rings inward; last is the centre */
typedef struct { double x, y, z; } V3;
static inline V3 v3(double x,double y,double z){V3 a={x,y,z};return a;}
static inline V3 add(V3 a,V3 b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V3 sub(V3 a,V3 b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V3 mul(V3 a,double s){return v3(a.x*s,a.y*s,a.z*s);} static inline double dot(V3 a,V3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V3 cross(V3 a,V3 b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);} static inline double nrm(V3 a){return sqrt(dot(a,a));}
static V3 X[NV],U[NV],F[NV]; static int TR[2*NN*RG][3],NT;
static double L=1.2,B=7e-5,BT=0,PHI=0,S=0,ML=0.001,MF=0.0005,G=0,KS=0,MU=0.4,RAD=0.0005,DRAG=0,VISC=0,MB=0; static double Bi[NN]; static int BEAD=0; static double psi_prev=0; static int psi_init=0; static double TWm=0;
static void mesh(void){ NT=0; for(int r=0;r<RG-1;r++)for(int i=0;i<NN;i++){int a=r*NN+i,b=r*NN+(i+1)%NN,c=a+NN,d=b+NN; if((i+r)&1){TR[NT][0]=a;TR[NT][1]=b;TR[NT++][2]=d;TR[NT][0]=a;TR[NT][1]=d;TR[NT++][2]=c;}else{TR[NT][0]=a;TR[NT][1]=b;TR[NT++][2]=c;TR[NT][0]=b;TR[NT][1]=d;TR[NT++][2]=c;}}
  for(int i=0;i<NN;i++){TR[NT][0]=(RG-1)*NN+i;TR[NT][1]=(RG-1)*NN+(i+1)%NN;TR[NT++][2]=NV-1;} for(int i=0;i<NN;i++)Bi[i]=1; }
static V3 rotto(V3 u,V3 a,V3 b){ /* parallel transport of u from unit tangent a to unit tangent b */ V3 c=cross(a,b);double d=dot(a,b); if(d<-0.9999)return u; return add(add(mul(u,d),cross(c,u)),mul(c,dot(c,u)/(1+d))); }
/* the turn of the twist free frame once round the closed line, followed without jumps */
static double holonomy(void){ V3 t0=sub(X[1],X[0]); t0=mul(t0,1/nrm(t0)); V3 u=fabs(t0.x)<0.8?v3(1,0,0):v3(0,1,0); u=sub(u,mul(t0,dot(u,t0))); u=mul(u,1/nrm(u)); V3 u0=u,t=t0; for(int i=1;i<=NN;i++){V3 e=sub(X[(i+1)%NN],X[i%NN]); e=mul(e,1/nrm(e)); u=rotto(u,t,e); t=e;} double p=atan2(dot(cross(u0,u),t0),dot(u0,u)); if(!psi_init){psi_init=1;psi_prev=p;} while(p-psi_prev>M_PI)p-=2*M_PI; while(p-psi_prev<-M_PI)p+=2*M_PI; psi_prev=p; return p; }
static double lineForces(void){ double l0=L/NN,E=0; double ks=KS>0?KS:12*B/(l0*l0*l0); static V3 kb[NN];
  for(int i=0;i<NN;i++){ int p=(i+NN-1)%NN,q=(i+1)%NN; V3 a=sub(X[i],X[p]),b=sub(X[q],X[i]); double la=nrm(a),lb=nrm(b),D=la*lb+dot(a,b); if(D<1e-12)D=1e-12; V3 w=mul(cross(a,b),2/D); kb[i]=w; double w2=dot(w,w),c=B*Bi[i]/l0; E+=0.5*c*w2; V3 g0=mul(add(mul(cross(b,w),-2),mul(b,w2)),1/D),g1=mul(sub(mul(cross(a,w),-2),mul(a,w2)),1/D); V3 f0=mul(g0,-c),f1=mul(g1,-c); F[p]=add(F[p],f0); F[q]=add(F[q],f1); F[i]=sub(F[i],add(f0,f1));
    double s=(lb-l0)*ks; V3 h=mul(b,s/lb); F[i]=add(F[i],h); F[q]=sub(F[q],h); }
  if(BT>0){ double m=PHI+holonomy(); TWm=m; double k=BT*m/L; E+=0.5*BT*m*m/L; for(int i=0;i<NN;i++){int p=(i+NN-1)%NN,q=(i+1)%NN; V3 gp=mul(kb[i],1/(2*l0)),gq=mul(kb[i],-1/(2*l0)); /* sign checked against finite differences in test 0 */ F[p]=sub(F[p],mul(gp,-k)); F[q]=sub(F[q],mul(gq,-k)); F[i]=add(F[i],mul(add(gp,gq),-k)); } }
  return E; }
static double filmForces(void){ double A=0; if(S<=0)return 0; for(int k=0;k<NT;k++){int a=TR[k][0],b=TR[k][1],c=TR[k][2]; V3 n=cross(sub(X[b],X[a]),sub(X[c],X[a])); double d=nrm(n); if(d<1e-14)continue; A+=0.5*d; n=mul(n,0.5*S/d); F[a]=add(F[a],cross(n,sub(X[b],X[c]))); F[b]=add(F[b],cross(n,sub(X[c],X[a]))); F[c]=add(F[c],cross(n,sub(X[a],X[b]))); } return A; }
/* quiet state by FIRE (Bitzek et al. 2006), masses scaled so that all parts settle at one pace; extra(): other forces */
static int quiet(int itmax,double tol,double mfilm,void(*extra)(void),double*Aout){ double l0=L/NN,ks=KS>0?KS:12*B/(l0*l0*l0); double save=KS; KS=ks; double dtm=1.6/sqrt(4*ks+16*B/(l0*l0*l0)),dt=dtm*0.3,al=0.1; int np=0,it; memset(U,0,sizeof U); double A=0,ref=B/(l0*l0);
  for(it=0;it<itmax;it++){ memset(F,0,sizeof F); lineForces(); A=filmForces(); if(extra)extra(); double P=0,vv=0,ff=0,mx=0; for(int i=0;i<NV;i++){double m=i<NN?1:mfilm; V3 a=mul(F[i],1/m); P+=m*dot(a,U[i]); vv+=m*dot(U[i],U[i]); ff+=m*dot(a,a); if(i<NN){double q=nrm(F[i]);if(q>mx)mx=q;}}
    if(P>0){ if(++np>6){dt=fmin(dt*1.1,dtm);al*=0.99;} } else {np=0;dt*=0.5;if(dt<dtm*0.02)dt=dtm*0.02;al=0.1;memset(U,0,sizeof U);vv=0;}
    double s=ff>0?al*sqrt(vv/ff):0; for(int i=0;i<NV;i++){double m=i<NN?1:mfilm; V3 a=mul(F[i],1/m); U[i]=add(mul(U[i],1-al),mul(a,s)); U[i]=add(U[i],mul(a,dt)); X[i]=add(X[i],mul(U[i],dt));}
    if(it>200&&mx<tol*ref)break; }
  KS=save; if(Aout)*Aout=A; return it; }
static void ring(double R,double amp,unsigned seed){ srand(seed); for(int r=0;r<RG;r++)for(int i=0;i<NN;i++){double a=2*M_PI*(i+0.5*r)/NN,q=R*(1-(double)r/RG); X[r*NN+i]=v3(q*cos(a),q*sin(a),amp*q*q/(R*R)*cos(2*a)+amp*0.05*(rand()/(double)RAND_MAX-.5));} X[NV-1]=v3(0,0,0); memset(U,0,sizeof U); psi_init=0; }
static void size3(double*h,double*wx,double*wy){ double z0=9,z1=-9,x0=9,x1=-9,y0=9,y1=-9; for(int i=0;i<NN;i++){z0=fmin(z0,X[i].z);z1=fmax(z1,X[i].z);x0=fmin(x0,X[i].x);x1=fmax(x1,X[i].x);y0=fmin(y0,X[i].y);y1=fmax(y1,X[i].y);} *h=z1-z0;*wx=x1-x0;*wy=y1-y0; }
