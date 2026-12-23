/* The newborn as it is printed: two pleated silicone skins joined at the rim, a sealed pod in the lower one, a valve at the stern. (Born, Not Made, 23 Dec 2026)
   Sheets of points, XPBD with small steps. A pleated skin gives way almost freely until the pleats are flat (LAM), then the silicone stretches.
   Air: a given flow through the cord; pressure from amount and volume (isothermal). Contact: the bowl of the head (height field), its lip, the water, friction. The arm holds the stern with a limited force. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define NX 61
#define NY 33
#define FX 109
#define FY 31
typedef struct{float x,y,z;}V; static V p[2*NX*NY],q[2*NX*NY],v[2*NX*NY],f[2*NX*NY]; static float w[2*NX*NY]; static int id[2][NX][NY],nv; static float FL[FX][FY];
typedef struct{int a,b;float l0,ks,kh;}E_; static E_ e[60000]; static int ne; typedef struct{int a,b,c;}T_; static T_ t[20000]; static int nt; typedef struct{int a,m,b;float d;}B_; static B_ bd[30000]; static int nb;
static float PRE=.25f,PMAX=1500,PT=12,XT=.46f; static float LAM=1.42,TS=0.0006,YM=0.35e6,ZW=0.048,SX=0.170,MU=0.35,PODM=0.030;
static float ell=0.160,wid=0.092,x0=0.0;
static float half(float s){ float a=fabsf(s); return powf(1-powf(a,2.3f),0.75f); }
static void ed(int a,int b,float width){ if(a==b)return; float dx=p[a].x-p[b].x,dy=p[a].y-p[b].y,l=sqrtf(dx*dx+dy*dy); if(l<1e-5f)return; e[ne++]=(E_){a,b,l,2e-2f*width/l*50,YM*TS*width/l/LAM}; }
#define GS (.6f/.7f)
static float AR[4000][34][2]; static int AH[8];
/* the middle line of the arm at a place x near its end; 0 when the arm is not there */
static int armz(int f,float x,float*z){ if(f>=AH[0])f=AH[0]-1; for(int k=32;k>12;k--){float a=AR[f][k][0],b=AR[f][k+1][0]; if(x>=a&&x<=b&&b>a){*z=AR[f][k][1]+(AR[f][k+1][1]-AR[f][k][1])*(x-a)/(b-a);return 1;}} return 0; }
static float T0=5; static float XF=-1,ZT=.080f,WF=.11f,BACK=0;      /* front of the swelling wall, its height, the length of its slope */
static float swell(float x,float y,float*d){ float u=(XF-x)/WF; *d=0; if(u<=0)return -1; float side=1-powf(fabsf(y)/.125f,4); if(side<0)side=0; if(u>=1)return ZT*side; *d=-ZT*side*6*u*(1-u)/WF; return ZT*side*u*u*(3-2*u); }
static float bowl(float x,float y,float*nx);
static float floorz(float x,float y,float*nx){ float a,b,z=bowl(x,y,&a),s=x<SX?swell(x,y,&b):-1; if(s>z){*nx=b;return s;} *nx=a; return z; }
static float bowl(float x,float y,float*nx){ y=fabsf(y); float u=(x+.18f*GS)/(.005f*GS),b=y/(.005f*GS); int i=(int)u,j=(int)b; if(i<0||i>=FX-1||j>=FY-1)return -1; u-=i;b-=j; float a=FL[i][j],c=FL[i+1][j],d=FL[i][j+1],g=FL[i+1][j+1]; if(a<-.5f||c<-.5f||d<-.5f||g<-.5f)return -1; *nx=((c-a)*(1-b)+(g-d)*b)/(.005f*GS); return (a*(1-u)+c*u)*(1-b)+(d*(1-u)+g*u)*b; }
int main(int n,char**A){ float flow=n>1?atof(A[1]):0.5f/60, vpush=n>2?atof(A[2]):0.03f, Fmax=n>3?atof(A[3]):2.0f, out0=n>4?atof(A[4]):0.0f; if(n>5)MU=atof(A[5]); if(n>6)PT=atof(A[6]); if(n>7)ZT=atof(A[7]); if(n>8)WF=atof(A[8]); if(n>9)XT=atof(A[9]); if(n>10)PRE=atof(A[10]); T0=1.5f+PRE/.1f; FILE*fi=fopen("floor.bin","rb"); if(fread(FL,4,FX*FY,fi)!=FX*FY)return 1; fclose(fi); fi=fopen("arm.bin","rb"); if(fread(AH,4,8,fi)!=8||fread(AR,8*34,AH[0],fi)!=AH[0])return 2; fclose(fi);
  for(int l=0;l<2;l++)for(int i=0;i<NX;i++)for(int j=0;j<NY;j++){ float s=2.f*i/(NX-1)-1; s*=.985f; float h=wid/2*half(s),y=h*(2.f*j/(NY-1)-1); if(l&&(j==0||j==NY-1||i==0||i==NX-1)){id[1][i][j]=id[0][i][j];continue;} id[l][i][j]=nv; float x=x0+ell/2*s,nx=0; p[nv]=(V){x,y,0}; nv++; }
  for(int l=0;l<2;l++)for(int i=0;i<NX;i++)for(int j=0;j<NY;j++){ float dx=ell/(NX-1),dy=wid/(NY-1); int a=id[l][i][j]; if(i<NX-1){ed(a,id[l][i+1][j],dy);} if(j<NY-1)ed(a,id[l][i][j+1],dx); if(i<NX-1&&j<NY-1){ ed(a,id[l][i+1][j+1],.35f*dx); ed(id[l][i+1][j],id[l][i][j+1],.35f*dx); int b=id[l][i+1][j],c=id[l][i+1][j+1],d=id[l][i][j+1]; T_ q1,q2; if((i+j)&1){q1=(T_){a,b,c};q2=(T_){a,c,d};}else{q1=(T_){a,b,d};q2=(T_){b,c,d};} if(!l){int z=q1.b;q1.b=q1.c;q1.c=z;z=q2.b;q2.b=q2.c;q2.c=z;} t[nt++]=q1;t[nt++]=q2; } if(i>0&&i<NX-1)bd[nb++]=(B_){id[l][i-1][j],a,id[l][i+1][j],0}; if(j>0&&j<NY-1)bd[nb++]=(B_){id[l][i][j-1],a,id[l][i][j+1],0}; }
  static float ms[2*NX*NY]; for(int k=0;k<nt;k++){ V a=p[t[k].a],b=p[t[k].b],c=p[t[k].c]; float ar=.5f*fabsf((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)); float m=ar*LAM*LAM*TS*1080/3; ms[t[k].a]+=m;ms[t[k].b]+=m;ms[t[k].c]+=m; }
  /* the pod: 50 x 30 mm, stiff, in the lower skin, a little ahead of the middle */ int pod[400],np=0; for(int i=0;i<NX;i++)for(int j=0;j<NY;j++){int a=id[0][i][j]; if(fabsf(p[a].x-x0-.01f)<.025f&&fabsf(p[a].y)<.015f)pod[np++]=a;} for(int k=0;k<np;k++)ms[pod[k]]+=PODM/np; for(int k=0;k<np;k++)for(int r=k+1;r<np;r++){ float dx=p[pod[k]].x-p[pod[r]].x,dy=p[pod[k]].y-p[pod[r]].y,l=sqrtf(dx*dx+dy*dy); if(l>.018f&&ne<59000)e[ne++]=(E_){pod[k],pod[r],l,-1,400}; }
  float M=0; for(int k=0;k<nv;k++){ if(ms[k]<3e-6f)ms[k]=3e-6f; M+=ms[k]; w[k]=1/ms[k]; }
  for(int k=0;k<nv;k++){ float nx,z=floorz(p[k].x,p[k].y,&nx); p[k].z=(z<0?0:z)+.0015f; } for(int l=1;l<2;l++)for(int i=0;i<NX;i++)for(int j=0;j<NY;j++){int a=id[1][i][j]; if(a!=id[0][i][j])p[a].z+=.003f;}
  fprintf(stderr,"mass %.1f g, skin %.1f g, points %d springs %d\n",1e3*M,1e3*(M-PODM),nv,ne); FILE*fo=fopen("water.bin","wb"); int hd[4]={NX,NY,nv,0}; fwrite(hd,4,4,fo); fwrite(id,4,2*NX*NY,fo);
  float h=1.f/3000,air=0,pr=0,Vol=0,xh=0,Fp=0; int st=id[0][0][NY/2]; int inside=1; float T=PT+T0+8; for(int s=0;s<T/h;s++){ float tm=s*h; float ih2=1/(h*h); Fp*=.9995f;
    /* the plan: 1 s rest, then the arm pushes until the stern has passed the lip; air from the moment the middle is out */
    float cx=0,cz=0; for(int k=0;k<nv;k++){cx+=p[k].x*ms[k];cz+=p[k].z*ms[k];} cx/=M;cz/=M; float bow=-9; for(int k=0;k<nv;k++)if(p[k].x>bow)bow=p[k].x;
    int fr=(int)(tm*60); if(fr>=AH[0])fr=AH[0]-1; float ftx=0,ftz=0; (void)AR; if(0)ftx=AR[fr][33][0]; if(0){float u=tm*60-fr;if(u>1)u=1;ftx+=(AR[fr+1][33][0]-ftx)*u;ftz+=(AR[fr+1][33][1]-ftz)*u;}
    inside=0; XF=-.16f+XT*fminf(1,fmaxf(0,(tm-T0)/PT)); 
    int blow=cx>SX-.01f; if(!blow){ if(tm<1+PRE/flow*1.0f&&Vol<PRE*1e-3f)air+=flow*1e-3f*h; } else if(pr<PMAX)air+=flow*1e-3f*h; /* m3 at ambient */
    Vol=0; for(int k=0;k<nt;k++){V a=p[t[k].a],b=p[t[k].b],c=p[t[k].c]; Vol+=(a.x*(b.y*c.z-b.z*c.y)-a.y*(b.x*c.z-b.z*c.x)+a.z*(b.x*c.y-b.y*c.x))/6;} float pt=9000*(air-Vol)/fmaxf(Vol,4e-5f); if(pt<-40)pt=-40; if(pt>3000)pt=3000; pr+=(pt-pr)*.02f;
    for(int k=0;k<nv;k++){int bath=0; f[k]=(V){0,0,-9.81f*ms[k]*(bath?.05f:1)};} for(int k=0;k<nt;k++){V a=p[t[k].a],b=p[t[k].b],c=p[t[k].c]; float ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z; float X=(uy*vz-uz*vy)/6,Y=(uz*vx-ux*vz)/6,Z=(ux*vy-uy*vx)/6; float zc=(a.z+b.z+c.z)/3,pw=pr; if(zc<ZW&&(a.x+b.x+c.x)/3>SX)pw-=9810*(ZW-zc); X*=pw;Y*=pw;Z*=pw; f[t[k].a].x+=X;f[t[k].a].y+=Y;f[t[k].a].z+=Z;f[t[k].b].x+=X;f[t[k].b].y+=Y;f[t[k].b].z+=Z;f[t[k].c].x+=X;f[t[k].c].y+=Y;f[t[k].c].z+=Z;}
    for(int k=0;k<nv;k++){ q[k]=p[k]; float d=(p[k].z<ZW&&p[k].x>SX)||0?1/(1+h*9):1/(1+h*2.f); v[k].x=(v[k].x+h*w[k]*f[k].x)*d; v[k].y=(v[k].y+h*w[k]*f[k].y)*d; v[k].z=(v[k].z+h*w[k]*f[k].z)*d; p[k].x+=h*v[k].x;p[k].y+=h*v[k].y;p[k].z+=h*v[k].z; }
    for(int it=0;it<2;it++){ for(int r=0;r<ne;r++){ int k=(s+it)&1?r:ne-1-r; E_*c=e+k; V d={p[c->b].x-p[c->a].x,p[c->b].y-p[c->a].y,p[c->b].z-p[c->a].z}; float l=sqrtf(d.x*d.x+d.y*d.y+d.z*d.z)+1e-9f,C,K; if(c->ks<0){C=l-c->l0;K=c->kh;} else if(l>c->l0*LAM){C=l-c->l0*LAM;K=c->kh;} else {C=l-c->l0;K=l<c->l0?c->ks*.3f:c->ks*.06f;} float lm=-C/(w[c->a]+w[c->b]+ih2/(K*2)); float g=lm/l; p[c->a].x-=g*w[c->a]*d.x;p[c->a].y-=g*w[c->a]*d.y;p[c->a].z-=g*w[c->a]*d.z;p[c->b].x+=g*w[c->b]*d.x;p[c->b].y+=g*w[c->b]*d.y;p[c->b].z+=g*w[c->b]*d.z; }
      for(int k=0;k<nb;k++){B_*b=bd+k; V m={(p[b->a].x+p[b->b].x)*.5f-p[b->m].x,(p[b->a].y+p[b->b].y)*.5f-p[b->m].y,(p[b->a].z+p[b->b].z)*.5f-p[b->m].z}; float K=.35f, W=.25f*(w[b->a]+w[b->b])+w[b->m]+ih2/(K*2); float g=1/W; p[b->m].x+=g*w[b->m]*m.x;p[b->m].y+=g*w[b->m]*m.y;p[b->m].z+=g*w[b->m]*m.z; p[b->a].x-=.5f*g*w[b->a]*m.x;p[b->a].y-=.5f*g*w[b->a]*m.y;p[b->a].z-=.5f*g*w[b->a]*m.z;p[b->b].x-=.5f*g*w[b->b]*m.x;p[b->b].y-=.5f*g*w[b->b]*m.y;p[b->b].z-=.5f*g*w[b->b]*m.z; }
      for(int i=1;i<NX-1;i++)for(int j=1;j<NY-1;j++){int a=id[0][i][j],b=id[1][i][j]; float d=p[b].z-p[a].z-.0012f; if(d<0){float g=-d/(w[a]+w[b]);p[b].z+=g*w[b];p[a].z-=g*w[a];}}
      for(int k=0;k<nv;k++){ float nx=0,z=floorz(p[k].x,p[k].y,&nx); if(z>-.5f&&p[k].z<z+.0008f){ float L=sqrtf(1+nx*nx),d=(z+.0008f-p[k].z)/L; if(d>.006f)d=.006f; if(it==1&&p[k].x<XF&&p[k].x<SX)Fp+=d*ms[k]*ih2*.0005f; p[k].x-=d*nx/L; p[k].z+=d/L; float dx=p[k].x-q[k].x,dy=p[k].y-q[k].y,dz=p[k].z-q[k].z,dn=(-nx*dx+dz)/L; dx+=dn*nx/L;dz-=dn/L; float r=sqrtf(dx*dx+dy*dy+dz*dz)+1e-12f,m=MU*d; if(m>r)m=r; p[k].x-=dx*m/r;p[k].y-=dy*m/r;p[k].z-=dz*m/r; } } }
    for(int k=0;k<nv;k++){ v[k]=(V){(p[k].x-q[k].x)/h,(p[k].y-q[k].y)/h,(p[k].z-q[k].z)/h}; float s2=v[k].x*v[k].x+v[k].y*v[k].y+v[k].z*v[k].z; if(s2>4){s2=2/sqrtf(s2);v[k].x*=s2;v[k].y*=s2;v[k].z*=s2;} }
    if(s%100==0){ float m[6]={tm,ftx,ftz,Fp,pr,Vol*1e3f}; fwrite(m,4,6,fo); fwrite(p,12,nv,fo); } if(s%1500==0){ float lo=9,hi=-9; for(int k=0;k<nv;k++){if(p[k].z<lo)lo=p[k].z;if(p[k].z>hi)hi=p[k].z;} fprintf(stderr,"t %4.1f stern %.0f bow %.0f mid %.0f z %.0f..%.0f mm arm %.2f N p %.0f Pa V %.3f L\n",tm,1e3*p[st].x,1e3*bow,1e3*cx,1e3*lo,1e3*hi,Fp,pr,Vol*1e3); } }
  fclose(fo); }
