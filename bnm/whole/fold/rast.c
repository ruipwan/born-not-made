#include <math.h>
#include <stdlib.h>
#include <string.h>
/* orthographic shaded picture: x (n,3) already in view space (x right, y up, z to the eye), tri, smooth normals */
void rast(const float*x,int n,const int*T,int nt,int W,int H,unsigned char*im,const float*col){ float*zb=malloc(W*H*4); for(int i=0;i<W*H;i++)zb[i]=-1e9; float*N=calloc(n*3,4);
 for(int k=0;k<nt;k++){const float*a=x+3*T[3*k],*b=x+3*T[3*k+1],*c=x+3*T[3*k+2]; float u[3],v[3]; for(int j=0;j<3;j++){u[j]=b[j]-a[j];v[j]=c[j]-a[j];} float m[3]={u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]}; for(int j=0;j<3;j++)for(int q=0;q<3;q++)N[3*T[3*k+q]+j]+=m[j]; }
 for(int k=0;k<nt;k++){const int*t=T+3*k; const float*a=x+3*t[0],*b=x+3*t[1],*c=x+3*t[2]; float d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabsf(d)<1e-9)continue; int x0=fmaxf(0,floorf(fminf(a[0],fminf(b[0],c[0])))),x1=fminf(W-1,ceilf(fmaxf(a[0],fmaxf(b[0],c[0])))),y0=fmaxf(0,floorf(fminf(a[1],fminf(b[1],c[1])))),y1=fminf(H-1,ceilf(fmaxf(a[1],fmaxf(b[1],c[1]))));
  for(int j=y0;j<=y1;j++)for(int i=x0;i<=x1;i++){ float px=i,py=j; float w1=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))/d,w2=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/d,w0=1-w1-w2; if(w0<-1e-4||w1<-1e-4||w2<-1e-4)continue; float z=w0*a[2]+w1*b[2]+w2*c[2]; if(z<=zb[j*W+i])continue; zb[j*W+i]=z; float m[3]; for(int q=0;q<3;q++)m[q]=w0*N[3*t[0]+q]+w1*N[3*t[1]+q]+w2*N[3*t[2]+q]; float L=sqrtf(m[0]*m[0]+m[1]*m[1]+m[2]*m[2])+1e-20; int back=m[2]<0; float s=m[2]<0?-1:1; for(int q=0;q<3;q++)m[q]*=s/L; float li=0.12+0.62*fmaxf(0,0.35*m[0]+0.80*m[1]+0.48*m[2])+0.22*m[2]; if(back)li*=0.55; float cc=col?col[k]:1; int o=3*((H-1-j)*W+i); im[o]=fminf(255,255*li*(cc)); im[o+1]=fminf(255,255*li); im[o+2]=fminf(255,255*li); } }
 free(zb);free(N);}
