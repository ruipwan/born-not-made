static float rfar; static float*TW;
/* open.c: the newborn of Born, Not Made (Whole process) with its two openings. An open tube of soft double wall with printed folds, 24 Dec 2026. From shell.c.
   The air is in the wall only. The room inside is open to the outside through the two openings, so no air pressure holds the body: its own wall does.
   The body is one double wall (two skins of silicone, air between them) meshed at its middle surface.
     stretch   every edge is a stiff spring of the double skin, E t (the skin hardly stretches: all growing is unfolding)
     crease    elastic hinge that wants the printed fold, k_c per length
     air       a wall with air of pressure p and thickness h wants the flat, full grown form back: moment at most p h^2 / 2 per length (the collapse moment of an inflated flat panel)
     contact   sheet against sheet (thickness grows with the air), sheet against the head of the parent (distance field) and the tank floor, with friction
     raft      the patch of the wall under the pod, blown up first: a stiff plate, moment at most p h^2 / 2 (5 kPa, 15 mm)
     water     hydrostatic pressure on the wetted outer side, drag; weight
   Solver: extended position based dynamics, one pass per small step (Macklin et al. 2016, 2019). Units m, kg, s, N.
   usage: open in.bin sched.txt out.bin */
#define NUU 141
#define NVV 192
static int KA=4,KB=10;
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#ifdef _OPENMP
#include <omp.h>
#endif
typedef float R; typedef struct{R x,y,z;} V;
static inline V vec(R x,R y,R z){V c={x,y,z};return c;} static inline V add(V a,V b){return vec(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sub(V a,V b){return vec(a.x-b.x,a.y-b.y,a.z-b.z);} static inline V mul(V a,R s){return vec(a.x*s,a.y*s,a.z*s);}
static inline R dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);} static inline R len(V a){return sqrtf(dot(a,a));}
static inline R cl(R x,R a,R b){return x<a?a:x>b?b:x;}
static int n,nt,ne,nh,NX,NY,NZ; static V *x,*q,*v,*xr; static R *w,*mass; static int (*T)[3],(*E)[2],(*H)[4]; static R *l0,*ke,*tf,*tp,*lh; static int *cr; static R hx,hy,hz,hh,*D; static int *pin;
static int npair,cappair; static int ecs[70],hcs[70],ecn,hcn; static R fu[141],hu[141],ths[141]; static R pin_,Vnow,rimlow=9,gelL; static double gelV,Vair; static int flooded; static double ps; static int pc; static int (*P)[2]; static R *pd;
static R sdf(V p,V*g){ p.x=(p.x-hx)/hh; R sy=p.y<0?-1:1; p.y=fabsf(p.y-0)/hh; p.z=(p.z-hz)/hh; if(p.x<0||p.x>=NX-1.001f||p.y>=NY-1.001f||p.z<0||p.z>=NZ-1.001f) return 1; int i=p.x,j=p.y,k=p.z; R a=p.x-i,b=p.y-j,c=p.z-k;
  #define DD(i,j,k) D[((i)*NY+(j))*NZ+(k)]
  R d000=DD(i,j,k),d001=DD(i,j,k+1),d010=DD(i,j+1,k),d011=DD(i,j+1,k+1),d100=DD(i+1,j,k),d101=DD(i+1,j,k+1),d110=DD(i+1,j+1,k),d111=DD(i+1,j+1,k+1);
  R c00=d000+(d100-d000)*a,c01=d001+(d101-d001)*a,c10=d010+(d110-d010)*a,c11=d011+(d111-d011)*a,c0=c00+(c10-c00)*b,c1=c01+(c11-c01)*b;
  if(g){ g->x=((d100-d000)*(1-b)*(1-c)+(d110-d010)*b*(1-c)+(d101-d001)*(1-b)*c+(d111-d011)*b*c); g->y=sy*((c10-c00)*(1-c)+(c11-c01)*c); g->z=c1-c0; R L=len(*g)+1e-9f; *g=mul(*g,1/L);} return c0+(c1-c0)*c; }
/* neighbours: a hash of cells */
static int *head,*nxt; static int HM; static inline int hk(int a,int b,int c){ unsigned h=(unsigned)a*73856093u^(unsigned)b*19349663u^(unsigned)c*83492791u; return h&(HM-1); }
static int *cs,*ci,*cc; static V*sx; static void pairs(R r){ R s=1/r; V lo=x[0],hi=x[0]; for(int i=1;i<n;i++){ lo.x=fminf(lo.x,x[i].x);lo.y=fminf(lo.y,x[i].y);lo.z=fminf(lo.z,x[i].z);hi.x=fmaxf(hi.x,x[i].x);hi.y=fmaxf(hi.y,x[i].y);hi.z=fmaxf(hi.z,x[i].z);} int A=(int)((hi.x-lo.x)*s)+3,B=(int)((hi.y-lo.y)*s)+3,C=(int)((hi.z-lo.z)*s)+3; size_t N=(size_t)A*B*C; static size_t cap=0; if(N+2>cap){ cap=2*N+2; free(cs); cs=malloc(cap*4);} if(!ci){ci=malloc(n*4);cc=malloc(n*4);sx=malloc(n*12);} memset(cs,0,(N+2)*4);
  for(int i=0;i<n;i++){ int c=(((int)((x[i].x-lo.x)*s)+1)*B+(int)((x[i].y-lo.y)*s)+1)*C+(int)((x[i].z-lo.z)*s)+1; cc[i]=c; cs[c+2]++; } for(size_t c=2;c<N+2;c++)cs[c]+=cs[c-1]; for(int i=0;i<n;i++){ int k=cs[cc[i]+1]++; ci[k]=i; } for(int k=0;k<n;k++)sx[k]=x[ci[k]];
  int off[13],m=0; for(int d=-1;d<=1;d++)for(int e=-1;e<=1;e++)for(int f=-1;f<=1;f++){ int o=(d*B+e)*C+f; if(o>0)off[m++]=o; }
  static int (*PP[2])[2]; static R*pp[2]; static int cn; int nn[2]={0,0}; if(!cn){ cn=n*30; for(int t=0;t<2;t++){PP[t]=malloc(cn*8);pp[t]=malloc(cn*4);} }
  #pragma omp parallel for num_threads(2) schedule(static)
  for(int half=0;half<2;half++){ int c0=0; int (*Q)[2]=PP[half]; R*qd=pp[half]; int*k0=ci; for(int a=half?n/2:0;a<(half?n:n/2);a++){ int i=ci[a],c=cc[i]; V xi=sx[a]; for(int o=-1;o<13;o++){ int s0=o<0?a+1:cs[c+off[o]],s1=cs[(o<0?c:c+off[o])+1]; for(int b=s0;b<s1;b++){ R dx=xi.x-sx[b].x,dy=xi.y-sx[b].y,dz=xi.z-sx[b].z; if(dx*dx+dy*dy+dz*dz<r*r){ int jv=ci[b]; R lr=len(sub(xr[i],xr[jv])); if(c0>=cn)continue; Q[c0][0]=i;Q[c0][1]=jv; R rr=0.28f*lr, rm=0.5f*(ths[i/NVV]+ths[jv/NVV]); if(rr>rm)rr=rm; if(dx*dx+dy*dy+dz*dz>(rr+0.0026f)*(rr+0.0026f))continue; qd[c0++]=rr; } } } } nn[half]=c0; }
  npair=0; for(int t=0;t<2;t++){ int m2=nn[t]; if(npair+m2>cappair)m2=cappair-npair; memcpy(P+npair,PP[t],m2*8); memcpy(pd+npair,pp[t],m2*4); npair+=m2; } }
static inline R dihed(int k,V*g,R*ok){ int a=H[k][0],b=H[k][1],c=H[k][2],d=H[k][3]; V e=sub(q[b],q[a]),ca=sub(q[c],q[a]),da=sub(q[d],q[a]); V n1=cross(e,ca),n2=cross(da,e); R L=len(e),s1=dot(n1,n1),s2=dot(n2,n2); *ok=0; if(L<1e-6f||s1<1e-14f||s2<1e-14f) return 0; *ok=1; V m1=mul(n1,1/s1),m2=mul(n2,1/s2);
  R th=atan2f(dot(cross(n1,n2),e)/L,dot(n1,n2)); g[2]=mul(m1,-L); g[3]=mul(m2,-L); V cb=sub(q[c],q[b]),db=sub(q[d],q[b]); 
  /* derivative with respect to the ends of the edge */ R t1=dot(cb,e)/L,t2=dot(db,e)/L,s_1=dot(ca,e)/L,s_2=dot(da,e)/L; g[0]=add(mul(m1,-t1),mul(m2,-t2)); g[1]=add(mul(m1,s_1),mul(m2,s_2)); return th; }
#define NC 43
/* schedule: time p h kc fold gz water damp tx ty tz pull back mu self  ke_scale target  (linear between rows) */
static R S[4096][NC]; static int ns; static void sched(R t,R*o){ int i=0; while(i<ns-2&&S[i+1][0]<t)i++; R u=cl((t-S[i][0])/(S[i+1][0]-S[i][0]+1e-9f),0,1); for(int k=0;k<NC;k++)o[k]=S[i][k]+(S[i+1][k]-S[i][k])*u; }
int main(int ac,char**av){ if(getenv("KA"))KA=atoi(getenv("KA")); if(getenv("KB"))KB=atoi(getenv("KB"));
  FILE*f=fopen(av[1],"rb"); int hd[8]; if(fread(hd,4,8,f)!=8)return 1; n=hd[0];nt=hd[1];ne=hd[2];nh=hd[3];NX=hd[4];NY=hd[5];NZ=hd[6];
  #define RD(p,c,s) p=malloc((size_t)(c)*(s)); if(fread(p,s,c,f)!=(size_t)(c)) return 2;
  RD(x,n,12) RD(xr,n,12) RD(v,n,12) RD(mass,n,4) RD(pin,n,4) RD(T,nt,12) RD(E,ne,8) RD(ke,ne,4) RD(H,nh,16) RD(cr,nh,4) RD(tp,nh,4) R hb[4]; if(fread(hb,4,4,f)!=4)return 3; hx=hb[0];hy=hb[1];hz=hb[2];hh=hb[3]; RD(D,(size_t)NX*NY*NZ,4) V*xp; RD(xp,n,12) fclose(f);
  q=malloc(n*12); w=malloc(n*4); l0=malloc(ne*4); tf=malloc(nh*4); lh=malloc(nh*4); for(int i=0;i<n;i++)w[i]=1/mass[i];
  R*lp=malloc(ne*4); for(int k=0;k<ne;k++){ l0[k]=len(sub(xr[E[k][0]],xr[E[k][1]])); lp[k]=len(sub(xp[E[k][0]],xp[E[k][1]])); } V g[4]; R ok; memcpy(q,xr,n*12); for(int k=0;k<nh;k++){ tf[k]=dihed(k,g,&ok); lh[k]=len(sub(xr[H[k][0]],xr[H[k][1]])); }
  /* colours: springs or hinges of one colour share no point, so two threads can work on them */
  { unsigned long long*u=calloc(n,8); int*c=malloc(ne*4); for(int k=0;k<ne;k++){ unsigned long long m=u[E[k][0]]|u[E[k][1]]; int b=__builtin_ctzll(~m); c[k]=b; u[E[k][0]]|=1ull<<b; u[E[k][1]]|=1ull<<b; if(b+1>ecn)ecn=b+1; } int (*E2)[2]=malloc(ne*8); R*k2=malloc(ne*4),*l2=malloc(ne*4),*l3=malloc(ne*4); int m=0; for(int b=0;b<ecn;b++){ ecs[b]=m; for(int k=0;k<ne;k++)if(c[k]==b){E2[m][0]=E[k][0];E2[m][1]=E[k][1];k2[m]=ke[k];l3[m]=lp[k];l2[m++]=l0[k];} } ecs[ecn]=m; E=E2;ke=k2;l0=l2;lp=l3;
    memset(u,0,n*8); c=malloc(nh*4); for(int k=0;k<nh;k++){ unsigned long long mm=0; for(int j=0;j<4;j++)mm|=u[H[k][j]]; int b=__builtin_ctzll(~mm); c[k]=b; for(int j=0;j<4;j++)u[H[k][j]]|=1ull<<b; if(b+1>hcn)hcn=b+1; } int (*H2)[4]=malloc(nh*16); int*r2=malloc(nh*4); R*a2=malloc(nh*4),*b2=malloc(nh*4),*c2=malloc(nh*4); m=0; for(int b=0;b<hcn;b++){ hcs[b]=m; for(int k=0;k<nh;k++)if(c[k]==b){ memcpy(H2[m],H[k],16); r2[m]=cr[k];a2[m]=tp[k];b2[m]=tf[k];c2[m++]=lh[k]; } } hcs[hcn]=m; H=H2;cr=r2;tp=a2;tf=b2;lh=c2; }
  HM=1<<17; head=malloc(HM*4); nxt=malloc(n*4); cappair=n*60; P=malloc(cappair*8); pd=malloc(cappair*4);
  FILE*s=fopen(av[2],"r"); R dt,fdt; if(fscanf(s,"%f %f",&dt,&fdt)!=2)return 4; while(ns<4096){ int k; for(k=0;k<NC;k++) if(fscanf(s,"%f",&S[ns][k])!=1)break; if(k<NC)break; ns++; } fclose(s);
  FILE*o=fopen(av[3],"wb"); R t=S[0][0],t1=S[ns-1][0],tn=t; int step=0; R*wt=calloc(n,4); V*Ff=malloc(n*12); R A[NC]; R Fmax=0; int npin=0; for(int i=0;i<n;i++)npin+=pin[i]!=0; R *hd0=malloc(n*4); double Fa=0,Fw=0; int Fc=0,Fn=0; double Fh=0;
  for(;t<=t1+1e-6f;t+=dt,step++){ sched(t,A); R p=A[1],h=A[2],kc=A[3],fold=A[4],gz=A[5],wz=A[6],damp=A[7],pull=A[11],back=A[12],mu=A[13],self=A[14],kst=A[15],tg=A[16],wdens=A[17],vback=A[18],floorz=A[19],kf=A[20],headon=A[21],hin=A[22],Vt=A[23]*1e-3f,Bg=A[24],b0=A[25],b1=A[26],by=A[27],bz=A[28],kr=A[29],bed=A[30],lift=A[31],fg=A[32],fl=A[33],fo=A[34],fe=A[35],lb=A[36],gx=A[37],gy=A[38],gzz=A[39],gk=A[40],top=A[41],hm=A[42]; if(hm<h)hm=h; double Va=0; for(int u=0;u<NUU;u++){ hu[u]=h+(hm-h)*fu[u]; ths[u]=self+(0.93f*hm-self>0?(0.93f*hm-self)*fu[u]:0); }
    if(step%6==0){ rfar=self; for(int u=0;u<NUU;u++)if(ths[u]>rfar)rfar=ths[u]; pairs(rfar+0.0026f); }
    /* forces */ for(int i=0;i<n;i++) Ff[i]=vec(0,0,-gz*mass[i]);
    /* water and gel: pressure on the outer skin, and on the inner skin where some stands in the room inside. That stands as high as outside while an opening is under the level; else it is what was left, and runs out over the lowest point of the two rims */
    if(wdens>0){ static R Li=-9; static double Vq=0; R zr=9; int wet=0; R Lw=-9; for(int e=0;e<2;e++){ int r0=e?(NUU-1)*NVV:0; for(int i=r0;i<r0+NVV;i++){ R Lo=(headon>0.5f&&x[i].x+back<0.27f)?hin:wz; R z=x[i].z-0.0f; if(z<zr)zr=z; if(z-Lo<rimlow)rimlow=z-Lo; if(z<Lo){wet=1; if(Lo>Lw)Lw=Lo;} } }
      if(Li<-8){ Li=getenv("DRY")?-1:hin; if(getenv("VQ")){ Vq=atof(getenv("VQ"))*1e-3; Li=zr; wet=0; } else wet=!getenv("DRY"); Lw=hin; }
      double Vb=0,Sb=0; for(int k=0;k<nt;k++){ int a=T[k][0],b=T[k][1],c=T[k][2]; V m=mul(add(add(x[a],x[b]),x[c]),1/3.f); V nn=cross(sub(x[b],x[a]),sub(x[c],x[a])); R ln=len(nn)+1e-12f, nz=nn.z/ln, hd=0.5f*(hu[a/NVV]-0.0015f), zi=m.z, zo=m.z; Va+=0.5*ln*2*hd; R Lo=wz; if(headon>0.5f&&m.x+back<0.27f) Lo=hin; R pr=0; if(zo<Lo) pr+=Lo-zo; if(zi<Li){ pr-=Li-zi; Vb-=0.5*nn.z*(Li-zi); Sb-=0.5*nn.z; }
        V fo=mul(nn,-wdens*9.81f*pr/6); /* the wall itself displaces: half its thickness on each side */ R up=((zo<Lo)+(zi<Li))*hd*ln*wdens*9.81f/6; fo.z+=up; Ff[a]=add(Ff[a],fo);Ff[b]=add(Ff[b],fo);Ff[c]=add(Ff[c],fo); }
      if(wet){ R d=Lw-Li; Li+=cl(d,-0.0002f,0.0002f); Vq=Vb; flooded++; } else { if(Sb>1e-4) Li+=cl((Vq-Vb)/Sb,-0.0005f,0.0005f); else Li+=Vq>1e-6?0.0002f:0; if(Li>zr){ Li=zr; if(Vb<Vq)Vq=Vb; } } gelV=Vq; gelL=Li; Vair=Va; }
    double Vn=0; for(int k=0;k<nt;k++) Vn+=dot(x[T[k][0]],cross(x[T[k][1]],x[T[k][2]])); { static int sg=0; for(int e=0;e<2;e++){ int r0=e?(NUU-1)*NVV:0; V c=vec(0,0,0); for(int i=0;i<NVV;i++)c=add(c,x[r0+i]); c=mul(c,1.f/NVV); double q0=0; for(int i=0;i<NVV;i++) q0+=dot(c,cross(x[r0+i],x[r0+(i+1)%NVV])); if(!sg){ /* which way the tube is turned: the first triangle holds two points of ring 0 in one order */ sg=1; for(int k=0;k<nt;k++){ int a=T[k][0],b=T[k][1],d=T[k][2]; int A2[3]={a,b,d}; for(int m=0;m<3;m++){ int p=A2[m],r=A2[(m+1)%3]; if(p<NVV&&r<NVV&&(p+1)%NVV==r){sg=-1;k=nt;break;} if(p<NVV&&r<NVV&&(r+1)%NVV==p){sg=1;k=nt;break;} } } } Vn+=(e?-1:1)*sg*q0; } } Vn/=6; pin_=0; Vnow=Vn;
    if(Vt<0){ pin_=-Vt*1e3f; for(int k=0;k<nt;k++){ int a=T[k][0],b=T[k][1],c=T[k][2]; V fo_=mul(cross(sub(x[b],x[a]),sub(x[c],x[a])),pin_/6); Ff[a]=add(Ff[a],fo_);Ff[b]=add(Ff[b],fo_);Ff[c]=add(Ff[c],fo_);} ps+=pin_; pc++; }
    if(Vt>0){ pin_=cl(Bg*(Vt/(R)fmax(Vn,1e-4)-1),-1500,6000); for(int k=0;k<nt;k++){ int a=T[k][0],b=T[k][1],c=T[k][2]; V fo=mul(cross(sub(x[b],x[a]),sub(x[c],x[a])),pin_/6); Ff[a]=add(Ff[a],fo);Ff[b]=add(Ff[b],fo);Ff[c]=add(Ff[c],fo);} ps+=pin_; pc++; }
    R dm=expf(-damp*dt); for(int i=0;i<n;i++){ v[i]=mul(add(v[i],mul(Ff[i],w[i]*dt)),dm); R L=len(v[i]); if(L>2.5f)v[i]=mul(v[i],2.5f/L); q[i]=add(x[i],mul(v[i],dt)); }
    R idt2=1/(dt*dt);
    /* the arm: the points at the valve follow the tip of the rod, with a limited force */
    if(pull>0){ V c=vec(0,0,0); for(int i=0;i<n;i++)if(pin[i]==1)c=add(c,q[i]); c=mul(c,1.f/npin); V d=sub(vec(A[8],A[9],A[10]),c); if(A[10]<-5)d.z=0; R L=len(d); R m=0; for(int i=0;i<n;i++)if(pin[i]==1)m+=mass[i]; R lim=pull*dt*dt/m; if(L>lim)d=mul(d,lim/L); Fa+=len(d)*m*idt2; Fc++; for(int i=0;i<n;i++)if(pin[i]==1)q[i]=add(q[i],d); }
    /* stretch */ for(int b0_=0;b0_<ecn;b0_++){ int b_=(step&1)?ecn-1-b0_:b0_;
    #pragma omp parallel for num_threads(2) schedule(static)
    for(int k=ecs[b_];k<ecs[b_+1];k++){ int a=E[k][0],b=E[k][1]; V d=sub(q[a],q[b]); R L=len(d); if(L<1e-9f)continue; R al=idt2/(ke[k]*kst); R la=-(L-lp[k]-(l0[k]-lp[k])*lb)/(w[a]+w[b]+al); V c=mul(d,la/L); q[a]=add(q[a],mul(c,w[a])); q[b]=sub(q[b],mul(c,w[b])); } }
    /* hinges */ for(int b0_=0;b0_<hcn;b0_++){ int b_=(step&1)?hcn-1-b0_:b0_;
    #pragma omp parallel for num_threads(2) schedule(static)
    for(int k=hcs[b_];k<hcs[b_+1];k++){ V g[4]; R ok; R th=dihed(k,g,&ok); if(!ok)continue; int*I=H[k]; R hh=0.5f*(hu[I[0]/NVV]+hu[I[1]/NVV]), mm=0.5f*p*hh*hh; R sw=0; for(int j=0;j<4;j++)sw+=w[I[j]]*dot(g[j],g[j]); R lk=lh[k],to=0,kk=0; 
        /* printed fold (crease) or the skin's own little stiffness */ R ts=tf[k]+(tp[k]-tf[k])*fold, d1=th-ts, lim=0; if(cr[k]==9){ kk=kr*lk; to=-kk*(th-tf[k]); lim=0.56f*lk; } else if(cr[k]){ kk=kc*lk; to=-kk*d1; lim=fabsf(to); } else { kk=kf*lk; to=-kk*(th-ts); lim=fabsf(to); }
        /* air: back to the full form, moment limited */ if(mm>0){ R d2=th-tf[k],ks=mm*lk/0.12f,m2=ks*d2,ml=mm*lk; lim+=ml; to-=m2; kk+=ks; }
        /* implicit step for this hinge */ R la=to/(idt2+ (kk)*sw), lm=lim/idt2; /* implicit, so it cannot overshoot; the moment itself is limited */ la=cl(la,-lm,lm); la=cl(la,-0.25f/(sw+1e-9f),0.25f/(sw+1e-9f)); for(int j=0;j<4;j++) q[I[j]]=add(q[I[j]],mul(g[j],la*w[I[j]])); } }
    /* bonds: where two folds touched in the print they stay stuck in points, so a seam can not go farther from the next one of its kind than a share f of the full distance, and a ring not farther from the ring two rows on. fg: the share while they hold; past the roof of the head (PEEL0, over PEELW) and on open water they let go, toward fe. FG0, FL0: the shares of the printed bud round and along */
    if(fg>0){ static R p0_=-1,pw_,G0,L0_; static int fi_=0; if(p0_<0){ p0_=getenv("PEEL0")?atof(getenv("PEEL0")):0.39f; pw_=getenv("PEELW")?atof(getenv("PEELW")):0.14f; G0=getenv("FG0")?atof(getenv("FG0")):0.47f; L0_=getenv("FL0")?atof(getenv("FL0")):0.48f; }
      if(!fi_){ fi_=1; R fx=getenv("FUX")?atof(getenv("FUX")):back; for(int u=0;u<NUU;u++){ R c_=0; for(int v=0;v<NVV;v+=6)c_+=x[u*NVV+v].x; R a=cl((c_/32+fx-p0_)/pw_,0,1); fu[u]=fo>0.5f?0:a*a*(3-2*a); } }
      for(int u=0;u<NUU;u+=2){ if(step%4==0){ R cx=0; for(int v=0;v<NVV;v+=6)cx+=q[u*NVV+v].x; cx=cx/32+back; R a=headon>0.5f?cl((cx-p0_)/pw_,0,1):1; a=a*a*(3-2*a); if(fo>0.5f)a=1; R up=0.35f*4*dt; if(a>fu[u])fu[u]=a<fu[u]+up?a:fu[u]+up; }
        R f=fg+(fe-fg)*fu[u]; if(f<0.995f) for(int v=0;v<NVV;v+=KA){ int i=u*NVV+v,j=u*NVV+(v+2*KA)%NVV; V d=sub(q[i],q[j]); R L=len(d),r=f*len(sub(xr[i],xr[j])); if(r<0.010f)r=0.010f; if(L>r){ V e=mul(d,0.35f*(L-r)/(w[i]+w[j]+1e-12f)/L); q[i]=sub(q[i],mul(e,w[i])); q[j]=add(q[j],mul(e,w[j])); } }
        if(u%KB==0&&u<=NUU-1-2*KB){ R fm=fg+(fe-fg)*fu[u+KB], fL=L0_+(1-L0_)*(fm-G0)/(1-G0); if(fL<L0_)fL=L0_; if(fL<0.995f) for(int v=0;v<NVV;v+=KA){ int i=u*NVV+v,j=i+2*KB*NVV; V d=sub(q[i],q[j]); R L=len(d),r=fL*len(sub(xr[i],xr[j])); if(L>r){ V e=mul(d,0.35f*(L-r)/(w[i]+w[j]+1e-12f)/L); q[i]=sub(q[i],mul(e,w[i])); q[j]=add(q[j],mul(e,w[j])); } } } } }
    /* the guide of the design step: patches of one pleat by one row are drawn, as a whole, to the scaled full form */
    if(gk>0){ int BU=(NUU-1)/KB,BV=NVV/(2*KA); for(int b=0;b<BU;b++){ int u0=b*KB,u1=b==BU-1?NUU:(b+1)*KB; for(int e=0;e<BV;e++){ V s_=vec(0,0,0); int c=0; for(int u=u0;u<u1;u++)for(int k=0;k<2*KA;k++){ int i=u*NVV+e*2*KA+k; V r=xr[i]; s_=add(s_,sub(vec(r.x*gx,r.y*gy,(r.z-0.19f)*gzz+0.19f),q[i])); c++; } s_=mul(s_,gk/c); for(int u=u0;u<u1;u++)for(int k=0;k<2*KA;k++){ int i=u*NVV+e*2*KA+k; q[i]=add(q[i],s_); } } } }
    if(top>-1) for(int i=0;i<n;i++) if(q[i].z>top) q[i].z+=0.25f*(top-q[i].z);
    /* contact in the sheet */ if(self>0) for(int k=0;k<npair;k++){ int a=P[k][0],b=P[k][1]; V d=sub(q[a],q[b]); R L=len(d),r=pd[k]; if(L<r&&L>1e-7f){ R c=0.5f*(r-L)/(w[a]+w[b])/L; V e=mul(d,c); q[a]=add(q[a],mul(e,w[a])); q[b]=sub(q[b],mul(e,w[b])); if(pd[k]>0.004f){ V dv=sub(sub(q[a],x[a]),sub(q[b],x[b])); V nn=mul(d,1/L); dv=sub(dv,mul(nn,dot(dv,nn))); R tl=len(dv); if(tl>1e-9f){ R m=mu*(r-L)*0.5f; if(m>tl)m=tl; dv=mul(dv,m/tl/(w[a]+w[b])*0.5f); q[a]=sub(q[a],mul(dv,w[a])); q[b]=add(q[b],mul(dv,w[b])); } } } }
    /* head and floor */ R rc=0.0035f; if(headon>0.5f)
    #pragma omp parallel for num_threads(2) schedule(static)
    for(int i=0;i<n;i++){ V y=q[i]; y.x+=back; V gg; R d=sdf(y,&gg); if(d<rc){ R pn=rc-d; if(pn>0.004f)pn=0.004f; q[i]=add(q[i],mul(gg,pn)); V u=sub(q[i],x[i]); u.x+=vback*dt; u=sub(u,mul(gg,dot(u,gg))); R tl=len(u); if(tl>1e-9f){ R m=mu*pn; if(m>tl)m=tl; q[i]=sub(q[i],mul(u,m/tl)); } } }
    for(int i=0;i<n;i++) if(q[i].z<floorz+rc){ q[i].z=floorz+rc; }
    /* the bed: the inner skin of the parent's double floor, blown up from behind. A plane through the lip (0.272, 0.107), falling toward the port by the angle bed; lift: how far it still lies below */
    if(lift>-1){ R sn=sinf(bed),cs=cosf(bed); for(int i=0;i<n;i++){ R X=q[i].x+back; if(X>0.274f)continue; R d=(q[i].z-(0.107f-lift))*cs+(X-0.272f)*sn; if(d<rc&&d>-0.05f){ R pn=rc-d; if(pn>0.004f)pn=0.004f; q[i].x+=sn*pn; q[i].z+=cs*pn; V u=sub(q[i],x[i]); u.x+=vback*dt; R un=u.x*sn+u.z*cs; u.x-=un*sn;u.z-=un*cs; R tl=len(u); if(tl>1e-9f){ R m=mu*pn; if(m>tl)m=tl; q[i]=sub(q[i],mul(u,m/tl)); } } } }
    Fn++; if(by>0){ static R padw=-1,pz0; if(padw<0){ padw=getenv("PAD")?atof(getenv("PAD")):9; pz0=getenv("PADZ")?atof(getenv("PADZ")):-9; } for(int i=0;i<n;i++){ const R k=0.04f; /* soft walls */ if(q[i].x<b0&&fabsf(q[i].y)<padw&&q[i].z<bz&&q[i].z>pz0&&q[i].x>b0-0.05f){ R e=k*(b0-q[i].x); if(e>0.0006f)e=0.0006f; q[i].x+=e; Fw+=e*mass[i]*idt2; } if(q[i].x>b1)q[i].x+=k*(b1-q[i].x); if(q[i].y>by)q[i].y+=k*(by-q[i].y); if(q[i].y<-by)q[i].y+=k*(-by-q[i].y); } }
    for(int i=0;i<n;i++){ v[i]=mul(sub(q[i],x[i]),1/dt); x[i]=q[i]; }
    { static int hold=-1; if(hold<0)hold=getenv("HOLD")!=0; if(hold&&step%8==0){ /* design step only: the body does not drift or turn */ double Mt=0; double c[3]={0},p_[3]={0},Lm[3]={0},I[3][3]={{0}}; for(int i=0;i<n;i++){ R m=mass[i]; Mt+=m; c[0]+=m*x[i].x;c[1]+=m*x[i].y;c[2]+=m*x[i].z; p_[0]+=m*v[i].x;p_[1]+=m*v[i].y;p_[2]+=m*v[i].z; } for(int j=0;j<3;j++){c[j]/=Mt;p_[j]/=Mt;} for(int i=0;i<n;i++){ double m=mass[i],r[3]={x[i].x-c[0],x[i].y-c[1],x[i].z-c[2]},u[3]={v[i].x-p_[0],v[i].y-p_[1],v[i].z-p_[2]}; Lm[0]+=m*(r[1]*u[2]-r[2]*u[1]);Lm[1]+=m*(r[2]*u[0]-r[0]*u[2]);Lm[2]+=m*(r[0]*u[1]-r[1]*u[0]); double rr=r[0]*r[0]+r[1]*r[1]+r[2]*r[2]; for(int a=0;a<3;a++)for(int b=0;b<3;b++)I[a][b]+=m*((a==b)*rr-r[a]*r[b]); }
        double A_=I[0][0],B_=I[0][1],C_=I[0][2],D_=I[1][1],E_=I[1][2],F_=I[2][2],dd=A_*(D_*F_-E_*E_)-B_*(B_*F_-E_*C_)+C_*(B_*E_-D_*C_); double iv[3][3]={{(D_*F_-E_*E_)/dd,(C_*E_-B_*F_)/dd,(B_*E_-C_*D_)/dd},{(C_*E_-B_*F_)/dd,(A_*F_-C_*C_)/dd,(B_*C_-A_*E_)/dd},{(B_*E_-C_*D_)/dd,(B_*C_-A_*E_)/dd,(A_*D_-B_*B_)/dd}}, om[3]; for(int a=0;a<3;a++)om[a]=iv[a][0]*Lm[0]+iv[a][1]*Lm[1]+iv[a][2]*Lm[2];
        for(int i=0;i<n;i++){ double r[3]={x[i].x-c[0],x[i].y-c[1],x[i].z-c[2]}; v[i].x-=p_[0]+om[1]*r[2]-om[2]*r[1]; v[i].y-=p_[1]+om[2]*r[0]-om[0]*r[2]; v[i].z-=p_[2]+om[0]*r[1]-om[1]*r[0]; } } }
    /* inner damping: the difference of speed along an edge */ if(tg>0) for(int k=0;k<ne;k++){ int a=E[k][0],b=E[k][1]; V d=mul(sub(v[a],v[b]),tg*0.5f); R s=w[a]+w[b]; v[a]=sub(v[a],mul(d,w[a]/s)); v[b]=add(v[b],mul(d,w[b]/s)); }
    if(t>=tn-1e-6f){ fwrite(x,12,n,o); double ek=0,es=0,sm=0; V lo=vec(9,9,9),hi=vec(-9,-9,-9); for(int i=0;i<n;i++){ ek+=0.5*mass[i]*dot(v[i],v[i]); lo.x=fminf(lo.x,x[i].x);lo.y=fminf(lo.y,x[i].y);lo.z=fminf(lo.z,x[i].z);hi.x=fmaxf(hi.x,x[i].x);hi.y=fmaxf(hi.y,x[i].y);hi.z=fmaxf(hi.z,x[i].z);} for(int k=0;k<ne;k++){ R e=len(sub(x[E[k][0]],x[E[k][1]]))/(lp[k]+(l0[k]-lp[k])*lb)-1; es+=e*e*l0[k]; sm+=l0[k]; }
      printf("t %.3f p %.0f h %.1f box %.0f %.0f %.0f mm  x %.3f %.3f z %.3f  Ek %.2e strain rms %.3f pairs %d arm %.2f N  push %.2f N  V %.2f L  rim over water %.0f mm  inside %.2f L to %.3f  wet %d  air %.2f L open %.2f\n",t,p,h*1e3,(hi.x-lo.x)*1e3,(hi.y-lo.y)*1e3,(hi.z-lo.z)*1e3,lo.x,hi.x,lo.z,ek,sqrt(es/sm),npair,Fc?Fa/Fc:0,Fn?Fw/Fn:0,Vnow*1e3,rimlow*1e3,gelV*1e3,gelL,flooded,Vair*1e3,fu[NUU-1]); ps=0;pc=0; rimlow=9;flooded=0; Fa=0;Fc=0;Fw=0;Fn=0; fflush(stdout); fflush(o); if(!(ek<1e6))return 9; tn+=fdt; }
  }
  fwrite(v,12,n,o); fclose(o); return 0; }
