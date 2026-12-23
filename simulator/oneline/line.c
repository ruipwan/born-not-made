/* line.c: one soft hollow line as arm, cord and body (Born, Not Made, light version, 23 Dec 2026).
   The same file is compiled for the tests on the computer and for the page (WebAssembly).
   A body is one line wound flat in two layers, floor and roof, joined at the rim, open at the lips. Air makes the line thicker, a thread in the wall keeps its length:
   the rings keep their size and move apart, so the flat map rises into a body (Siefert et al. 2019). Every layer is a sheet with a rest metric: 1 along the ring, L(ring, air) across.
   Solver: extended position based dynamics with small steps (Macklin, Mueller, Chentanez 2016; Macklin et al. 2019). Units: m, kg, s, N. z up, water at z = 0. */
#include <math.h>
#include <string.h>
#ifdef __wasm__
#define API(n) __attribute__((export_name(#n)))
#else
#define API(n)
#endif
#define NJ 41
#define NI 21
#define NVB (2*NJ*NI)
#define NB 2
#define NR 96
#define NC 2
#define NG 24                     /* samples of the code of a line, rim to middle */
#define MAXE (NVB*4)
#define MAXK (NVB*2)
typedef struct { float x,y,z; } V;
static inline V add(V a,V b){V c={a.x+b.x,a.y+b.y,a.z+b.z};return c;} static inline V sub(V a,V b){V c={a.x-b.x,a.y-b.y,a.z-b.z};return c;} static inline V mul(V a,float s){V c={a.x*s,a.y*s,a.z*s};return c;}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){V c={a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};return c;} static inline float len(V a){return sqrtf(dot(a,a));}
static inline float clampf(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float smooth(float x){x=clampf(x,0,1);return x*x*(3-2*x);}
typedef struct { int a,b; float ex,ey,nax,nay,nbx,nby,da,db,wl,l0,al; unsigned char lay; } Edge;
typedef struct { int a,b,c; float wa,wc,al; } Bend;
typedef struct {
  int on,nv,ne,nk; int id[2][NJ][NI]; V p[NVB],q[NVB],v[NVB]; float w[NVB],ar[NVB]; Edge e[MAXE]; Bend k[MAXK];
  float X[NJ][NI],Y[NJ][NI],D[NJ][NI];                    /* the flat map: place, and distance to the rim */
  float a1,a2,b,front,xm;                                  /* full grown outline: front and back length, half width; how much of the rim is not grown yet; where the lips begin (share of the front length) */
  float air,air0,kin,heart; float code[NG]; float cx,cy,yaw; float tiltk; int hv[9];
} Body;
static Body B[NB];
typedef struct { int on,n; V p[NR],q[NR],v[NR]; float rl[NR]; float w,Bs,l; int base,tip; V bp,bd,tp; } Cord;
static Cord C[NC];
static float G=9.81f,HT=0.0025f,RHO=1.34f,Yn=600,Yt=5000,DB=1.5e-3f,MU=0.12f,LMAX=0.42f; static int HOLD=1; static float tnow=0;
/* ---- the outline: four circular arcs; the lines at equal distance from the rim are arcs about the same centres, so every ring is a smaller outline of the same family */
static void arcs(const Body*b,float x,float*Rc,float*c){ float a=x>=0?b->a1:b->a2; *Rc=(a*a+b->b*b->b)/(2*b->b); *c=*Rc-b->b; }
static float halfw(const Body*b,float x){ float R,c; arcs(b,x,&R,&c); R-=b->front; float s=R*R-x*x; if(s<=0)return 0; s=sqrtf(s)-c; return s>0?s:0; }
static float tipx(const Body*b,int fr){ float R,c; arcs(b,fr?1:-1,&R,&c); R-=b->front; float s=R*R-c*c; return s>0?sqrtf(s):0; }
static void ringOf(const Body*b,float x,float y,float*d,float*nx,float*ny){ float R,c; arcs(b,x,&R,&c); float yy=fabsf(y)+c,r=sqrtf(x*x+yy*yy); *d=R-b->front-r; *nx=x/r; *ny=(y<0?-yy:yy)/r; }
static float code(const Body*b,float d){ float dm=b->b-b->front; float u=clampf((d+b->front)/b->b,0,0.9999f)*(NG-1); (void)dm; int i=(int)u; float f=u-i; return b->code[i]*(1-f)+b->code[i+1]*f; }
static float stretch(const Body*b,int lay,float d){ return lay? 1+LMAX*b->air*code(b,d) : 1+0.02f*b->air; }
static float restLen(const Body*b,const Edge*e){ float la=stretch(b,e->lay,e->da),lb=stretch(b,e->lay,e->db); float n1=e->ex*e->nax+e->ey*e->nay,t1=-e->ex*e->nay+e->ey*e->nax,n2=e->ex*e->nbx+e->ey*e->nby,t2=-e->ex*e->nby+e->ey*e->nbx; return 0.5f*(sqrtf(la*la*n1*n1+t1*t1)+sqrtf(lb*lb*n2*n2+t2*t2)); }
static void rest(Body*b){ for(int i=0;i<b->ne;i++)b->e[i].l0=restLen(b,&b->e[i]); }
static float stx(const Body*b,int j){ float u=2.0f*j/(NJ-1)-1; float s=u<0?-1:1,m=fabsf(u); float g=1-powf(1-m,1.35f); g=0.55f*m+0.45f*g; float T=tipx(b,u>=0); return s*T*0.95f*g; }
static void layout(Body*b){ for(int j=0;j<NJ;j++){ float x=stx(b,j),w=halfw(b,x); for(int i=0;i<NI;i++){ float y=w*(2.0f*i/(NI-1)-1),d,nx,ny; b->X[j][i]=x;b->Y[j][i]=y; ringOf(b,x,y,&d,&nx,&ny); b->D[j][i]=d<0?0:d; } } }
static int lipj(const Body*b){ for(int j=0;j<NJ;j++)if(b->X[j][0]>b->xm*tipx(b,1))return j; return NJ; }
static void addEdge(Body*b,int l,int j,int i,int j2,int i2,float wid){ int a=b->id[l][j][i],c=b->id[l][j2][i2]; if(a==c||b->ne>=MAXE)return; Edge*e=&b->e[b->ne]; e->a=a;e->b=c;e->lay=l; e->ex=b->X[j2][i2]-b->X[j][i];e->ey=b->Y[j2][i2]-b->Y[j][i]; float L=sqrtf(e->ex*e->ex+e->ey*e->ey); if(L<1e-6f)return; float d; ringOf(b,b->X[j][i],b->Y[j][i],&d,&e->nax,&e->nay); e->da=d<0?0:d; ringOf(b,b->X[j2][i2],b->Y[j2][i2],&d,&e->nbx,&e->nby); e->db=d<0?0:d;
  float c1=(e->ex*e->nax+e->ey*e->nay)/L,c2=(e->ex*e->nbx+e->ey*e->nby)/L,cn=0.5f*(c1*c1+c2*c2); float Y=Yn*cn+Yt*(1-cn); e->wl=wid; e->al=L/(Y*wid); b->ne++; }
static void addBend(Body*b,int l,int j0,int i0,int j1,int i1,int j2,int i2,float wid){ int a=b->id[l][j0][i0],m=b->id[l][j1][i1],c=b->id[l][j2][i2]; if(a==m||m==c||a==c||b->nk>=MAXK)return; float l1=hypotf(b->X[j1][i1]-b->X[j0][i0],b->Y[j1][i1]-b->Y[j0][i0]),l2=hypotf(b->X[j2][i2]-b->X[j1][i1],b->Y[j2][i2]-b->Y[j1][i1]); if(l1<2e-4f||l2<2e-4f)return; Bend*k=&b->k[b->nk++]; float s=2/(l1+l2); k->a=a;k->b=m;k->c=c;k->wa=s/l1;k->wc=s/l2; float A=wid*0.5f*(l1+l2); /* energy D/2 |curvature|^2 A; the row is scaled so that its gradient is of order one */ float sc=1/(k->wa+k->wc); k->wa*=sc;k->wc*=sc; k->al=sc*sc/(DB*A); }
/* build a body: numbers, springs, masses. keep: keep the places (the body grew) */
static void topology(Body*b){ int n=0,jl=lipj(b); for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++)b->id[0][j][i]=n++; for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++){ int rim=(i==0||i==NI-1),tip=(j==0||j==NJ-1),lips=j>=jl; if((rim&&!lips)||(tip&&!lips)) b->id[1][j][i]=b->id[0][j][i]; else b->id[1][j][i]=n++; } b->nv=n; }
static void springs(Body*b){ b->ne=b->nk=0; for(int i=0;i<b->nv;i++)b->ar[i]=0; for(int l=0;l<2;l++){ for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++){ float dx=j<NJ-1?b->X[j+1][i]-b->X[j][i]:b->X[j][i]-b->X[j-1][i],dy=i<NI-1?b->Y[j][i+1]-b->Y[j][i]:b->Y[j][i]-b->Y[j][i-1]; if(dy<1e-5f)dy=1e-5f;
      if(j<NJ-1)addEdge(b,l,j,i,j+1,i,dy*(i==0||i==NI-1?0.5f:1)); if(i<NI-1)addEdge(b,l,j,i,j,i+1,dx*(j==0||j==NJ-1?0.5f:1)); if(j<NJ-1&&i<NI-1){ float ws=0.5f*dx*dy/hypotf(dx,dy); addEdge(b,l,j,i,j+1,i+1,ws);addEdge(b,l,j+1,i,j,i+1,ws); float A=dx*dy/4; b->ar[b->id[l][j][i]]+=A;b->ar[b->id[l][j+1][i]]+=A;b->ar[b->id[l][j][i+1]]+=A;b->ar[b->id[l][j+1][i+1]]+=A; }
      if(j>0&&j<NJ-1)addBend(b,l,j-1,i,j,i,j+1,i,dy); if(i>0&&i<NI-1)addBend(b,l,j,i-1,j,i,j,i+1,dx); } }
  for(int i=0;i<b->nv;i++){ float m=b->ar[i]*RHO; if(m<6e-6f)m=6e-6f; b->w[i]=1/m; } if(b->heart>0)for(int i=0;i<NI;i++){ int k=b->id[0][0][i]; float m=1/b->w[k]+b->heart/NI; b->w[k]=1/m; } }
static void place(Body*b){ float c=cosf(b->yaw),s=sinf(b->yaw); for(int l=0;l<2;l++)for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++){ int k=b->id[l][j][i]; b->p[k].x=b->cx+c*b->X[j][i]-s*b->Y[j][i]; b->p[k].y=b->cy+s*b->X[j][i]+c*b->Y[j][i]; b->p[k].z=l?HT*1.02f:0; b->v[k].x=b->v[k].y=b->v[k].z=0; } for(int k=0;k<b->nv;k++)b->q[k]=b->p[k]; }
/* where the body is: middle and direction, from the rim */
static void frame(Body*b){ V f={0,0,0},r={0,0,0}; for(int i=0;i<NI;i++){ f=add(f,b->p[b->id[0][NJ-3][i]]); r=add(r,b->p[b->id[0][2][i]]); } f=mul(f,1.0f/NI);r=mul(r,1.0f/NI); float xf=b->X[NJ-3][0],xr=b->X[2][0],u=-xr/(xf-xr); b->cx=r.x+(f.x-r.x)*u; b->cy=r.y+(f.y-r.y)*u; b->yaw=atan2f(f.y-r.y,f.x-r.x); }
/* the point of a layer over a place of the plan: cell and weights, corrected for the present form */
static int locate(const Body*b,int l,float x,float y,int*J,int*I,float*U,float*Vv){ float c=cosf(b->yaw),s=sinf(b->yaw),dx=x-b->cx,dy=y-b->cy,lx=c*dx+s*dy,ly=-s*dx+c*dy; float ox=lx,oy=ly; for(int it=0;it<4;it++){ int j=0; if(lx<b->X[0][0]||lx>b->X[NJ-1][0])return 0; { int a=0,e=NJ-1; while(e-a>1){int m=(a+e)>>1; if(b->X[m][0]<=lx)a=m;else e=m;} j=a; } float u=(lx-b->X[j][0])/(b->X[j+1][0]-b->X[j][0]); float w=b->Y[j][NI-1]*(1-u)+b->Y[j+1][NI-1]*u; if(w<1e-5f||fabsf(ly)>w)return 0; float t=(ly/w+1)*0.5f*(NI-1); int i=(int)t; if(i>NI-2)i=NI-2; float v=t-i; *J=j;*I=i;*U=u;*Vv=v;
    V p00=b->p[b->id[l][j][i]],p10=b->p[b->id[l][j+1][i]],p01=b->p[b->id[l][j][i+1]],p11=b->p[b->id[l][j+1][i+1]]; float px=(1-u)*((1-v)*p00.x+v*p01.x)+u*((1-v)*p10.x+v*p11.x),py=(1-u)*((1-v)*p00.y+v*p01.y)+u*((1-v)*p10.y+v*p11.y); float ex=x-px,ey=y-py; if(it==3)return ex*ex+ey*ey<4e-6f; lx+=c*ex+s*ey; ly+=-s*ex+c*ey; if(fabsf(lx-ox)>0.03f||fabsf(ly-oy)>0.03f)return 0; } return 1; }
/* a point of one skin against a layer of another body: side +1 keeps the point above the layer, -1 below. Returns the correction */
static float touch(V*p,V*q,float w,Body*A,int l,float side,float gap,float mu){ int j,i;float u,v; if(!locate(A,l,p->x,p->y,&j,&i,&u,&v))return 0; int k[4]={A->id[l][j][i],A->id[l][j+1][i],A->id[l][j][i+1],A->id[l][j+1][i+1]}; float g[4]={(1-u)*(1-v),u*(1-v),(1-u)*v,u*v}; V s={0,0,0},s0={0,0,0}; for(int m=0;m<4;m++){s=add(s,mul(A->p[k[m]],g[m]));s0=add(s0,mul(A->q[k[m]],g[m]));}
  V tu=sub(add(mul(A->p[k[1]],1-v),mul(A->p[k[3]],v)),add(mul(A->p[k[0]],1-v),mul(A->p[k[2]],v))),tv=sub(add(mul(A->p[k[2]],1-u),mul(A->p[k[3]],u)),add(mul(A->p[k[0]],1-u),mul(A->p[k[1]],u))); V n=cross(tu,tv); float L=len(n); if(L<1e-12f)return 0; n=mul(n,1/L); if(n.z<0)n=mul(n,-1); float d=(p->z-s.z)*n.z*side-gap; if(d>=0||d<-0.02f)return 0;
  float W=w; for(int m=0;m<4;m++)W+=g[m]*g[m]*A->w[k[m]]; if(d<-0.0015f)d=-0.0015f; float c=-d/W*side; V dn=mul(n,c); *p=add(*p,mul(dn,w)); for(int m=0;m<4;m++)A->p[k[m]]=sub(A->p[k[m]],mul(dn,g[m]*A->w[k[m]]));
  if(mu>0){ V r=sub(sub(*p,*q),sub(s,s0)); r=sub(r,mul(n,dot(r,n))); float R=len(r),lim=mu*(-d); if(R>1e-9f){ float f=(R<lim?1:lim/R)/W; V t=mul(r,-f); *p=add(*p,mul(t,w)); for(int m=0;m<4;m++)A->p[k[m]]=sub(A->p[k[m]],mul(t,g[m]*A->w[k[m]])); } } return -d/W; }
static int flip=0;
static inline void doEdge(Body*b,Edge*e,float ih2){ V*p=b->p; float*w=b->w; V d=sub(p[e->b],p[e->a]); float L2=dot(d,d); if(L2<1e-14f)return; float L=sqrtf(L2),wa=w[e->a],wb=w[e->b],s=(L-e->l0)/((wa+wb+e->al*ih2)*L); p[e->a]=add(p[e->a],mul(d,s*wa)); p[e->b]=sub(p[e->b],mul(d,s*wb)); }
static inline void doBend(Body*b,Bend*k,float ih2){ V*p=b->p; float*w=b->w,g=k->wa+k->wc; V c={k->wa*p[k->a].x-p[k->b].x*g+k->wc*p[k->c].x,k->wa*p[k->a].y-p[k->b].y*g+k->wc*p[k->c].y,k->wa*p[k->a].z-p[k->b].z*g+k->wc*p[k->c].z}; float W=k->wa*k->wa*w[k->a]+g*g*w[k->b]+k->wc*k->wc*w[k->c]+k->al*ih2; V s=mul(c,-1/W); p[k->a]=add(p[k->a],mul(s,k->wa*w[k->a])); p[k->b]=sub(p[k->b],mul(s,g*w[k->b])); p[k->c]=add(p[k->c],mul(s,k->wc*w[k->c])); }
static void solveBody(Body*b,float h){ float ih2=1/(h*h); V*p=b->p; float*w=b->w; if(flip&1){ for(int n=0;n<b->ne;n++)doEdge(b,&b->e[n],ih2); for(int n=0;n<b->nk;n++)doBend(b,&b->k[n],ih2); } else { for(int n=b->nk-1;n>=0;n--)doBend(b,&b->k[n],ih2); for(int n=b->ne-1;n>=0;n--)doEdge(b,&b->e[n],ih2); }
  /* roof over floor */ for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++){ int a=b->id[0][j][i],c=b->id[1][j][i]; if(a==c)continue; float edge=(i<2||i>NI-3||j<2||j>NJ-3)?0.4f:1; float d=p[c].z-p[a].z-HT*edge; if(d<0){ float s=-d/(w[a]+w[c]); p[c].z+=s*w[c]; p[a].z-=s*w[a]; } } }
static V rear(const Body*b){ V c={0,0,0}; for(int i=0;i<NI;i++)c=add(c,b->p[b->id[0][0][i]]); return mul(c,1.0f/NI); }
/* base: 0 free, 1 held at bp along bd, 2+m held at the bead of body m, looking forward. tip: 0 free, 1 held at tp, 2+m tied to the bead of body m (both ways) */
static void solveCord(Cord*c,float h){ float ih2=1/(h*h),w=c->w; int n=c->n; V*p=c->p; if(n<2)return; if(c->base>=2){ Body*b=&B[c->base-2]; V r=rear(b); float ca=cosf(b->yaw),sa=sinf(b->yaw); V f={ca,sa,0.12f}; f=mul(f,1/len(f)); c->bp.x=r.x+0.006f*ca;c->bp.y=r.y+0.006f*sa;c->bp.z=r.z+0.006f; c->bd=f; }
  int cb=c->base?1:0,ct=c->tip==1?1:0; if(cb){ p[n-1]=c->bp; if(n>2)p[n-2]=add(c->bp,mul(c->bd,c->rl[n-2])); } if(ct)p[0]=c->tp;
#define FW(i) ((cb&&(i)>=n-2&&n>2)||(cb&&(i)==n-1)||(ct&&(i)==0)?0:w)
  for(int it=0;it<2;it++){ for(int k=0;k<n-1;k++){ int i=(it^(flip&1))?k:n-2-k; float wa=FW(i),wb=FW(i+1); if(wa+wb<=0)continue; V d=sub(p[i+1],p[i]); float L=len(d); if(L<1e-9f)continue; float s=(L-c->rl[i])/((wa+wb)*L); p[i]=add(p[i],mul(d,s*wa)); p[i+1]=sub(p[i+1],mul(d,s*wb)); }
    float al=c->l*c->l*c->l/c->Bs; for(int k=1;k<n-1;k++){ int i=(it^(flip&1))?k:n-1-k; float w0=FW(i-1),w1=FW(i),w2=FW(i+1); float a=c->l/fmaxf(c->rl[i-1],0.3f*c->l),b=c->l/fmaxf(c->rl[i],0.3f*c->l); V e={a*(p[i-1].x-p[i].x)+b*(p[i+1].x-p[i].x),a*(p[i-1].y-p[i].y)+b*(p[i+1].y-p[i].y),a*(p[i-1].z-p[i].z)+b*(p[i+1].z-p[i].z)}; float W=a*a*w0+(a+b)*(a+b)*w1+b*b*w2+al*ih2; V s=mul(e,-1/W); p[i-1]=add(p[i-1],mul(s,a*w0)); p[i]=sub(p[i],mul(s,(a+b)*w1)); p[i+1]=add(p[i+1],mul(s,b*w2)); } }
  if(c->tip>=2){ Body*b=&B[c->tip-2]; V r=rear(b); r.x-=0.004f*cosf(b->yaw); r.y-=0.004f*sinf(b->yaw); V d=sub(p[0],r); float W=w,g=1.0f/NI; for(int i=0;i<NI;i++)W+=g*g*b->w[b->id[0][0][i]]; V s=mul(d,1/W); p[0]=sub(p[0],mul(s,w)); for(int i=0;i<NI;i++){ int k=b->id[0][0][i]; b->p[k]=add(b->p[k],mul(s,g*b->w[k])); } } }
/* the arm pushes: the bead of a body is led to a place, with a limited force; the heading is held as by a stiff arm. drvF is the force in N */
static struct { int m; float x,y,yaw,fmax,F; } D_;
static void drive(float h){ if(D_.m<0||!B[D_.m].on||B[D_.m].kin>0)return; Body*b=&B[D_.m]; V r=rear(b); float dx=D_.x-r.x,dy=D_.y-r.y,g=1.0f/NI,W=0; for(int i=0;i<NI;i++)W+=g*g*b->w[b->id[0][0][i]]; float L=sqrtf(dx*dx+dy*dy),lam=L/W,lim=D_.fmax*h*h; float f=lam>lim?lim/lam:1; for(int i=0;i<NI;i++){ int k=b->id[0][0][i]; b->p[k].x+=f*lam*(L>0?dx/L:0)*g*b->w[k]; b->p[k].y+=f*lam*(L>0?dy/L:0)*g*b->w[k]; } D_.F+=0.02f*(f*lam/(h*h)-D_.F); float e=D_.yaw-b->yaw; while(e>3.14159f)e-=6.28318f; while(e<-3.14159f)e+=6.28318f; e*=0.004f; for(int i=0;i<b->nv;i++){ float x=b->p[i].x-r.x,y=b->p[i].y-r.y; b->p[i].x-=e*y; b->p[i].y+=e*x; } }
/* one small step */
static float pushSum=0; static int DBG=15;
static void step(float h){ tnow+=h; flip++; for(int m=0;m<NB;m++){ Body*b=&B[m]; if(!b->on||b->kin>0)continue; for(int i=0;i<b->nv;i++){ V*p=&b->p[i],*v=&b->v[i]; b->q[i]=*p; float a=-G; if(p->z<0.0004f&&b->ar[i]>0){ float dep=clampf(0.0004f-p->z,0,0.02f); a+=1000*G*(b->ar[i]*dep+(i<NI&&b->heart>0?4.4e-7f*clampf(dep/0.012f,0,1):0))*b->w[i]; float k=1/(1+h*14); v->z*=k; float kh=1/(1+h*1.6f); v->x*=kh;v->y*=kh; } v->z+=h*a; float ka=1/(1+h*2.2f); v->x*=ka;v->y*=ka;v->z*=ka; *p=add(*p,mul(*v,h)); } }
  for(int r=0;r<NC;r++){ Cord*c=&C[r]; if(!c->on)continue; for(int i=0;i<c->n;i++){ c->q[i]=c->p[i]; c->v[i].z-=h*G*(c->p[i].z>0.001f?1:-1.5f); float k=1/(1+h*(c->p[i].z>0.002f?5:14)); c->v[i]=mul(c->v[i],k); c->p[i]=add(c->p[i],mul(c->v[i],h)); } }
  for(int m=0;m<NB;m++)if(B[m].on&&B[m].kin<=0){ Body*b=&B[m]; float cx=0,cy=0,M=0,L0=0,L1=0,I=0; for(int i=0;i<b->nv;i++){ float ms=1/b->w[i]; M+=ms; cx+=ms*b->q[i].x; cy+=ms*b->q[i].y; } cx/=M;cy/=M; for(int i=0;i<b->nv;i++){ float ms=1/b->w[i],x=b->q[i].x-cx,y=b->q[i].y-cy; L0+=ms*(x*(b->p[i].y-b->q[i].y)-y*(b->p[i].x-b->q[i].x)); I+=ms*(x*x+y*y); } solveBody(b,h); for(int i=0;i<b->nv;i++){ float ms=1/b->w[i],x=b->q[i].x-cx,y=b->q[i].y-cy; L1+=ms*(x*(b->p[i].y-b->q[i].y)-y*(b->p[i].x-b->q[i].x)); } float t=(L0-L1)/I; for(int i=0;i<b->nv;i++){ float x=b->q[i].x-cx,y=b->q[i].y-cy; b->p[i].x-=t*y; b->p[i].y+=t*x; } }
  if(B[0].on&&B[1].on&&B[1].kin<=0){ Body*P=&B[0],*N=&B[1]; for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++){ int a=N->id[0][j][i],c=N->id[1][j][i]; if(DBG&1)touch(&N->p[a],&N->q[a],N->w[a],P,0,1,HT,MU); if(DBG&2)pushSum+=touch(&N->p[c],&N->q[c],N->w[c],P,1,-1,HT,MU); if(a!=c)continue; }
    for(int j=NJ/2;j<NJ;j++)for(int i=0;i<NI;i++){ int a=P->id[0][j][i],c=P->id[1][j][i]; if(DBG&4)pushSum+=touch(&P->p[c],&P->q[c],P->w[c],N,1,1,HT,MU); if(DBG&8)touch(&P->p[a],&P->q[a],P->w[a],N,0,-1,HT,MU); } }
  drive(h);
  for(int r=0;r<NC;r++){ Cord*c=&C[r]; if(!c->on)continue; solveCord(c,h); if(((flip+r)&1)==0)continue; /* contact every second step */ for(int i=(c->tip?1:0);i<c->n-(c->base?2:0);i++)for(int m=0;m<NB;m++){ Body*b=&B[m]; if(!b->on||b->kin>0)continue; float dx=c->p[i].x-b->cx,dy=c->p[i].y-b->cy; if(dx*dx+dy*dy>0.03f)continue; int in=(r==0&&m==0)||(r==1&&m==1); if(in){ touch(&c->p[i],&c->q[i],c->w,b,1,-1,0.002f,0.05f); touch(&c->p[i],&c->q[i],c->w,b,0,1,0.002f,0.15f); } else touch(&c->p[i],&c->q[i],c->w,b,1,1,0.002f,0.1f); } }
  float ih=1/h; for(int m=0;m<NB;m++){ Body*b=&B[m]; if(!b->on||b->kin>0)continue; for(int i=0;i<b->nv;i++){ b->v[i]=mul(sub(b->p[i],b->q[i]),ih); float s=len(b->v[i]); if(s>3)b->v[i]=mul(b->v[i],3/s); } } for(int r=0;r<NC;r++){ Cord*c=&C[r]; if(c->on)for(int i=0;i<c->n;i++){ c->v[i]=mul(sub(c->p[i],c->q[i]),ih); float s=len(c->v[i]); if(s>4)c->v[i]=mul(c->v[i],4/s); } } }
/* ---- what the page and the tests call */
API(make) void make(int m,float a1,float a2,float b_,float front,float xm,float heart){ Body*b=&B[m]; b->on=1;b->a1=a1;b->a2=a2;b->b=b_;b->front=front;b->xm=xm;b->heart=heart;b->air=0;b->kin=0;b->cx=b->cy=b->yaw=0; layout(b);topology(b);springs(b);rest(b);place(b); }
API(setcode) void setcode(int m,int i,float v){ B[m].code[i]=v; }
API(setair) void setair(int m,float a){ B[m].air=a; rest(&B[m]); }
API(setpose) void setpose(int m,float x,float y,float yaw){ B[m].cx=x;B[m].cy=y;B[m].yaw=yaw; place(&B[m]); }
API(regrow) void regrow(int m,float front){ Body*b=&B[m]; float old=b->front; if(old==front)return; b->front=front; layout(b); springs(b); rest(b); }
API(turnoff) void turnoff(int m){ B[m].on=0; }
API(kinem) void kinem(int m,float k){ B[m].kin=k; if(k<=0)for(int i=0;i<B[m].nv;i++){B[m].q[i]=B[m].p[i];B[m].v[i].x=B[m].v[i].y=B[m].v[i].z=0;} }
/* the newborn lies on the floor of the parent while the line is laid: it follows the floor */
API(lieon) void lieon(int m,int on,float lx,float ly,float lyaw){ Body*b=&B[m],*P=&B[on]; frame(P); float c=cosf(P->yaw),s=sinf(P->yaw); b->cx=P->cx+c*lx-s*ly;b->cy=P->cy+s*lx+c*ly;b->yaw=P->yaw+lyaw; float cc=cosf(b->yaw),ss=sinf(b->yaw); for(int l=0;l<2;l++)for(int j=0;j<NJ;j++)for(int i=0;i<NI;i++){ int k=b->id[l][j][i]; float x=b->cx+cc*b->X[j][i]-ss*b->Y[j][i],y=b->cy+ss*b->X[j][i]+cc*b->Y[j][i],z=0; int J,I;float u,v; if(locate(P,0,x,y,&J,&I,&u,&v))z=(1-u)*((1-v)*P->p[P->id[0][J][I]].z+v*P->p[P->id[0][J][I+1]].z)+u*((1-v)*P->p[P->id[0][J+1][I]].z+v*P->p[P->id[0][J+1][I+1]].z)+HT; b->p[k].x=x;b->p[k].y=y;b->p[k].z=z+(l&&b->id[1][j][i]!=b->id[0][j][i]?HT:0); } }
static float held[NB]; API(hold) void hold(int m,float k){ held[m]=k; }
static void moor(Body*b,float k){ if(k<=0)return; V c={0,0,0},v={0,0,0}; float M=0,L=0,I=0; for(int i=0;i<b->nv;i++){ float m=1/b->w[i]; M+=m; c=add(c,mul(b->p[i],m)); v=add(v,mul(b->v[i],m)); } c=mul(c,1/M);v=mul(v,1/M); for(int i=0;i<b->nv;i++){ float m=1/b->w[i],x=b->p[i].x-c.x,y=b->p[i].y-c.y; L+=m*(x*(b->v[i].y-v.y)-y*(b->v[i].x-v.x)); I+=m*(x*x+y*y); } float o=L/I; for(int i=0;i<b->nv;i++){ float x=b->p[i].x-c.x,y=b->p[i].y-c.y; b->v[i].x-=k*(v.x-o*y); b->v[i].y-=k*(v.y+o*x); } }
API(advance) void advance(int n,float h){ for(int i=0;i<n;i++){ for(int m=0;m<NB;m++)if(B[m].on&&B[m].kin<=0){ frame(&B[m]); moor(&B[m],held[m]); } step(h); } }
API(cordnew) void cordnew(int r,int n,float l,float Bs,float massPerM,float x,float y,float z,float dx,float dy){ Cord*c=&C[r]; c->on=1;c->n=n;c->l=l;c->Bs=Bs;c->w=1/(massPerM*l); c->base=c->tip=0; for(int i=0;i<n;i++){ float u=(n-1-i)*l; V p={x+dx*u,y+dy*u,z}; c->p[i]=c->q[i]=p; c->v[i].x=c->v[i].y=c->v[i].z=0; c->rl[i]=l; } }
API(cordoff) void cordoff(int r){ C[r].on=0; }
API(cordstiff) void cordstiff(int r,float Bs){ C[r].Bs=Bs; }
API(cordbase) void cordbase(int r,int mode,float x,float y,float z,float dx,float dy,float dz){ Cord*c=&C[r]; c->base=mode; V b={x,y,z},d={dx,dy,dz}; c->bp=b;c->bd=d; }
API(cordtip) void cordtip(int r,int mode,float x,float y,float z){ Cord*c=&C[r]; c->tip=mode; V b={x,y,z}; c->tp=b; }
API(cordlen) float cordlen(int r){ float s=0; for(int i=0;i<C[r].n-1;i++)s+=C[r].rl[i]; return s; }
API(cordn) int cordn(int r){ return C[r].n; }
/* feed at the root (dl > 0 gives more line, dl < 0 draws it in) */
API(feed) void feed(int r,float dl){ Cord*c=&C[r]; int n=c->n; if(!c->on||n<2)return; c->rl[n-2]+=dl; while(c->rl[n-2]>1.5f*c->l&&n<NR){ /* a new node next to the root */ float R=c->rl[n-2]; c->p[n]=c->p[n-1];c->q[n]=c->q[n-1];c->v[n]=c->v[n-1]; V a=c->p[n-2],b=c->p[n]; float u=c->l/R; c->p[n-1]=add(mul(a,1-u),mul(b,u)); c->q[n-1]=c->p[n-1]; c->v[n-1]=c->v[n-2]; c->rl[n-2]=c->l; c->rl[n-1]=R-c->l; n++; } while(c->rl[n-2]<0.5f*c->l&&n>3){ float R=c->rl[n-2]; c->p[n-2]=c->p[n-1];c->q[n-2]=c->q[n-1];c->v[n-2]=c->v[n-1]; n--; c->rl[n-2]+=R; } c->n=n; }
/* draw in at the tip */
API(reel) void reel(int r,float dl){ Cord*c=&C[r]; int n=c->n; if(!c->on||n<3)return; c->rl[0]-=dl; while(c->rl[0]<0.5f*c->l&&n>3){ float R=c->rl[0]; for(int i=1;i<n-1;i++){ c->p[i]=c->p[i+1];c->q[i]=c->q[i+1];c->v[i]=c->v[i+1]; } for(int i=0;i<n-2;i++)c->rl[i]=c->rl[i+1]; c->rl[0]+=R; n--; } if(c->rl[0]<0.0005f)c->rl[0]=0.0005f; c->n=n; }
API(driveto) void driveto(int m,float x,float y,float yaw,float fmax){ D_.m=m;D_.x=x;D_.y=y;D_.yaw=yaw;D_.fmax=fmax; if(m<0)D_.F=0; }
API(driveforce) float driveforce(void){ return D_.F; }
/* the newborn is the parent of the next run: it takes the first place, its own line becomes the arm, and the world is turned so that it lies in the middle */
API(adopt) void adopt(void){ frame(&B[1]); memcpy(&B[0],&B[1],sizeof(Body)); B[1].on=0; memcpy(&C[0],&C[1],sizeof(Cord)); C[1].on=0; if(C[0].base>=2)C[0].base=2; Body*b=&B[0]; float c=cosf(-b->yaw),s=sinf(-b->yaw),x0=b->cx,y0=b->cy;
#define TR(P_) { float x=P_.x-x0,y=P_.y-y0; P_.x=c*x-s*y; P_.y=s*x+c*y; }
#define TV(P_) { float x=P_.x,y=P_.y; P_.x=c*x-s*y; P_.y=s*x+c*y; }
  for(int i=0;i<b->nv;i++){ TR(b->p[i]) TR(b->q[i]) TV(b->v[i]) } for(int i=0;i<C[0].n;i++){ TR(C[0].p[i]) TR(C[0].q[i]) TV(C[0].v[i]) } b->cx=b->cy=b->yaw=0; }
API(ptr_cord) V* ptr_cord(int r){ return C[r].p; } API(ptr_D) float* ptr_D(int m){ return &B[m].D[0][0]; }
API(ptr_p) V* ptr_p(int m){ return B[m].p; } API(ptr_id) int* ptr_id(int m){ return &B[m].id[0][0][0]; } API(ptr_X) float* ptr_X(int m){ return &B[m].X[0][0]; } API(ptr_Y) float* ptr_Y(int m){ return &B[m].Y[0][0]; } API(nv) int nv(int m){ return B[m].nv; } API(get) float get(int m,int k){ Body*b=&B[m]; switch(k){ case 0:return b->cx; case 1:return b->cy; case 2:return b->yaw; case 3:return b->air; case 4:return b->front; case 5:return tipx(b,1); case 6:return tipx(b,0); case 7:return b->b-b->front; case 8: return b->p[b->id[1][NJ/2][NI/2]].z; case 9: return b->p[b->id[0][NJ/2][NI/2]].z; case 10:return b->p[b->id[1][NJ/2][NI/2]].x; case 11:return b->p[b->id[1][NJ/2][NI/2]].y; } return 0; }
API(dim) int dim(int k){ return k==0?NJ:k==1?NI:k==2?NR:NG; }
API(friction) void friction(float mu){ MU=mu; }
API(material) void material(float yn,float yt,float db,float lmax){ Yn=yn;Yt=yt;DB=db;LMAX=lmax; }
API(impulse) void impulse(int m,float x,float y){ Body*b=&B[m]; for(int i=0;i<b->nv;i++){ b->v[i].x+=x; b->v[i].y+=y; } }
/* turn about the middle of mass, rad/s */
API(spin) void spin(int m,float o){ Body*b=&B[m]; float cx=0,cy=0,M=0; for(int i=0;i<b->nv;i++){ float q=1/b->w[i]; M+=q; cx+=q*b->p[i].x; cy+=q*b->p[i].y; } cx/=M; cy/=M; for(int i=0;i<b->nv;i++){ b->v[i].x-=o*(b->p[i].y-cy); b->v[i].y+=o*(b->p[i].x-cx); } }
API(shove) void shove(int m,float x,float y,float z,float r,float fx,float fy,float fz){ Body*b=&B[m]; for(int i=0;i<b->nv;i++){ float dx=b->p[i].x-x,dy=b->p[i].y-y,dz=b->p[i].z-z,d2=(dx*dx+dy*dy+dz*dz)/(r*r); if(d2<4){ float g=expf(-d2*2); b->v[i].x+=fx*g;b->v[i].y+=fy*g;b->v[i].z+=fz*g; } } }
API(contactsum) float contactsum(void){ float s=pushSum; pushSum=0; return s; }
#ifndef __wasm__
static double volume(Body*b){ double V_=0; for(int j=0;j<NJ-1;j++)for(int i=0;i<NI-1;i++){ double z=0; for(int a=0;a<2;a++)for(int c=0;c<2;c++)z+=(b->p[b->id[1][j+a][i+c]].z-b->p[b->id[0][j+a][i+c]].z)/4; double A=(b->X[j+1][i]-b->X[j][i])*0.5*((b->Y[j][i+1]-b->Y[j][i])+(b->Y[j+1][i+1]-b->Y[j+1][i])); V_+=z*A; } return V_; }
#endif
