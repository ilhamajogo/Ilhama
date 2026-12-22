// Read-only inventory of an OTBM map. No map output, no version rewriting.
#include <fstream>
#include <iostream>
#include <vector>
#include <map>
#include <cstdint>
#include <stdexcept>
#include <iterator>
#include <algorithm>
#include <array>
using namespace std;
struct Node { unsigned type; vector<unsigned char> props; bool done=false; };
int main(int argc,char**argv){
 try {
  if(argc!=2)throw runtime_error("Usage: map_audit path/to/map.otbm");
  ifstream f(argv[1],ios::binary|ios::ate);
  if(!f||f.tellg()<10||f.tellg()>500000000)throw runtime_error("Invalid file size");
  f.seekg(0);
  vector<unsigned char> d((istreambuf_iterator<char>(f)),{});
  if(!((d[0]=='O'&&d[1]=='T'&&d[2]=='B'&&d[3]=='M')||(d[0]==0&&d[1]==0&&d[2]==0&&d[3]==0)))throw runtime_error("Invalid signature");
  vector<Node> st;
  map<unsigned,uint64_t> nodes,ids,unknown,attrs;
  uint64_t tiles=0,items=0,roots=0;
  size_t maxDepth=0;
  auto flush=[&](Node& n){
   if(n.done)return;
   n.done=true;
   auto& p=n.props;
   auto u16=[&](size_t i){if(i+2>p.size())throw runtime_error("short item id");return (unsigned)(p[i]|(p[i+1]<<8));};
   if(n.type==5||n.type==14){
    tiles++;size_t i=n.type==14?6:2;
    if(p.size()<i)throw runtime_error("short tile");
    while(i<p.size()){
     unsigned a=p[i++];
     if(a==3){if(i+4>p.size())throw runtime_error("short flags");i+=4;}
     else if(a==9){ids[u16(i)]++;items++;i+=2;}
     else{unknown[a]++;break;}
    }
   }else if(n.type==6){ids[u16(0)]++;items++;if(p.size()>2)attrs[p[2]]++;}
  };
  for(size_t i=4;i<d.size();i++){
   unsigned c=d[i];
   if(c==254){
    if(!st.empty())flush(st.back());else if(++roots!=1)throw runtime_error("Multiple roots");
    if(++i>=d.size()||st.size()>64)throw runtime_error("Invalid node start");
    nodes[d[i]]++;st.push_back(Node{d[i],{}});
    maxDepth=max(maxDepth,st.size());
   }else if(c==255){
    if(st.empty())throw runtime_error("Unbalanced end");
    flush(st.back());st.pop_back();
   }else{
    if(st.empty()||st.back().done)throw runtime_error("Unexpected properties");
    if(c==253){if(++i>=d.size())throw runtime_error("Truncated escape");c=d[i];}
    st.back().props.push_back(c);
   }
  }
  if(!st.empty()||roots!=1)throw runtime_error("Incomplete map");
  cout<<"bytes "<<d.size()<<" tiles "<<tiles<<" items "<<items<<" unique_item_ids "<<ids.size()<<" max_depth "<<maxDepth<<"\n";
  for(auto [k,v]:nodes)cout<<"node "<<k<<" "<<v<<"\n";
  for(auto [k,v]:unknown)cout<<"unknown_tile_attr "<<k<<" "<<v<<"\n";
  for(auto [k,v]:attrs)cout<<"item_first_attr "<<k<<" "<<v<<"\n";
  for(auto [k,v]:ids)cout<<"item_id "<<k<<" "<<v<<"\n";
  return unknown.empty()?0:1;
 }catch(const exception& e){cerr<<e.what()<<"\n";return 2;}
}
