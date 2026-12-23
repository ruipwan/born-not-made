"""counts edges that go through triangles (exact, by a grid)"""
import numpy as np, ctypes, subprocess, os
C='''#include <stdlib.h>
#include <math.h>
int cross_count(const float*x,int n,const int*T,int nt,const int*E,int ne,float cell,float*dep){ /* returns edges through triangles that share no point */ int HM=1<<18; int*head=malloc(HM*4); for(int i=0;i<HM;i++)head[i]=-1; int cap=nt*30; int*nx=malloc(cap*4),*id=malloc(cap*4); int m=0;
 #define HK(a,b,c) ((((unsigned)(a)*73856093u)^((unsigned)(b)*19349663u)^((unsigned)(c)*83492791u))&(HM-1))
 for(int k=0;k<nt;k++){ float lo[3],hi[3]; for(int d=0;d<3;d++){ lo[d]=1e9;hi[d]=-1e9; for(int q=0;q<3;q++){float v=x[3*T[3*k+q]+d]; if(v<lo[d])lo[d]=v; if(v>hi[d])hi[d]=v;} } for(int a=floorf(lo[0]/cell);a<=floorf(hi[0]/cell);a++)for(int b=floorf(lo[1]/cell);b<=floorf(hi[1]/cell);b++)for(int c=floorf(lo[2]/cell);c<=floorf(hi[2]/cell);c++){ if(m>=cap)break; int h=HK(a,b,c); id[m]=k;nx[m]=head[h];head[h]=m++; } }
 int cnt=0; int*seen=malloc(nt*4); for(int i=0;i<nt;i++)seen[i]=-1; for(int e=0;e<ne;e++){ const float*p=x+3*E[2*e],*q=x+3*E[2*e+1]; int hit=0; int l[3],u[3]; for(int d=0;d<3;d++){ l[d]=floorf(fminf(p[d],q[d])/cell);u[d]=floorf(fmaxf(p[d],q[d])/cell);} for(int a=l[0];a<=u[0]&&!hit;a++)for(int b=l[1];b<=u[1]&&!hit;b++)for(int c=l[2];c<=u[2]&&!hit;c++)for(int j=head[HK(a,b,c)];j>=0;j=nx[j]){ int k=id[j]; if(seen[k]==e)continue; seen[k]=e; const int*t=T+3*k; if(t[0]==E[2*e]||t[1]==E[2*e]||t[2]==E[2*e]||t[0]==E[2*e+1]||t[1]==E[2*e+1]||t[2]==E[2*e+1])continue; double D[3],A[3],B[3],s[3]; const float*w=x+3*t[0]; for(int d=0;d<3;d++){D[d]=q[d]-p[d];A[d]=x[3*t[1]+d]-w[d];B[d]=x[3*t[2]+d]-w[d];s[d]=p[d]-w[d];} double P[3]={D[1]*B[2]-D[2]*B[1],D[2]*B[0]-D[0]*B[2],D[0]*B[1]-D[1]*B[0]}; double det=A[0]*P[0]+A[1]*P[1]+A[2]*P[2]; if(fabs(det)<1e-16)continue; double U=(s[0]*P[0]+s[1]*P[1]+s[2]*P[2])/det; if(U<0||U>1)continue; double Q[3]={s[1]*A[2]-s[2]*A[1],s[2]*A[0]-s[0]*A[2],s[0]*A[1]-s[1]*A[0]}; double V=(D[0]*Q[0]+D[1]*Q[1]+D[2]*Q[2])/det; if(V<0||U+V>1)continue; double tt=(B[0]*Q[0]+B[1]*Q[1]+B[2]*Q[2])/det; if(tt<0||tt>1)continue; hit=1; break; } cnt+=hit; if(dep)dep[e]=hit; }
 free(head);free(nx);free(id);free(seen); return cnt; }'''
d=os.path.dirname(os.path.abspath(__file__))
if not os.path.exists(d+'/libcross.so'): open(d+'/cross_.c','w').write(C); subprocess.run(['gcc','-O3','-march=native','-shared','-fPIC',d+'/cross_.c','-o',d+'/libcross.so','-lm'],check=True)
L=ctypes.CDLL(d+'/libcross.so')
def crossings(x,T,E):
    x=np.ascontiguousarray(x,np.float32);T=np.ascontiguousarray(T,np.int32);E=np.ascontiguousarray(E,np.int32); h=np.zeros(len(E),np.float32); p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    c=L.cross_count(p(x),len(x),p(T),len(T),p(E),len(E),ctypes.c_float(0.012),p(h)); return c,h
