#include <bits/stdc++.h>
#include <atcoder/all>
using namespace std;
int op(int a,int b) { return a+b; }
int e() { return 0; }
int mapping(int f,int x) { return f+x; }
int composition(int a,int b) { return a+b; }
int id() { return 0; }
int main() {
    atcoder::dsu d(5); d.merge(0,1); assert(d.same(0,1) && !d.same(0,2));
    atcoder::fenwick_tree<long long> ft(4); ft.add(1,7); assert(ft.sum(0,4)==7);
    atcoder::segtree<int,op,e> st(vector<int>{1,2,3}); assert(st.prod(0,3)==6);
    atcoder::lazy_segtree<int,op,e,int,mapping,composition,id> lazy(vector<int>{1,2,3});
    lazy.apply(1,5); assert(lazy.get(1)==7);
    using mint=atcoder::modint998244353;
    assert((mint(3).inv()*3).val()==1);
    atcoder::dynamic_modint<0>::set_mod(1000000007);
    using dm=atcoder::dynamic_modint<0>;
    assert((dm(1000000006)*dm(1000000006)).val()==1);
    // More than 60 elements exercises the NTT path rather than naive multiplication.
    auto cv=atcoder::convolution(vector<mint>(128,1),vector<mint>(128,1));
    assert(cv.size()==255 && cv[127].val()==128 && cv.back().val()==1);
    auto cvll=atcoder::convolution_ll(vector<long long>{1000000000,2},vector<long long>{1000000000,3});
    assert((cvll==vector<long long>{1000000000000000000LL,5000000000LL,6}));
    atcoder::scc_graph sg(3); sg.add_edge(0,1); sg.add_edge(1,0); assert(sg.scc().size()==2);
    atcoder::two_sat sat(2); sat.add_clause(0,true,1,true); assert(sat.satisfiable());
    atcoder::mf_graph<int> mf(3); mf.add_edge(0,1,4); mf.add_edge(1,2,3); assert(mf.flow(0,2)==3);
    atcoder::mcf_graph<int,long long> mcf(3); mcf.add_edge(0,1,2,3); mcf.add_edge(1,2,2,4);
    assert((mcf.flow(0,2)==pair<int,long long>{2,14}));
    assert(atcoder::pow_mod(2,10,1000)==24);
    assert(atcoder::inv_mod(3,7)==5);
    assert((atcoder::crt({2,3},{3,5})==pair<long long,long long>{8,15}));
    assert(atcoder::floor_sum(4,10,6,3)==3);
    auto sa=atcoder::suffix_array(string("banana")); assert((sa==vector<int>{5,3,1,0,4,2}));
    assert((atcoder::lcp_array(string("banana"),sa)==vector<int>{1,3,0,0,2}));
    assert((atcoder::z_algorithm(string("aaaa"))==vector<int>{4,3,2,1}));
    priority_queue<int> q; q.push(4); q.push(7); assert(q.top()==7);
    unordered_map<string,int> m{{"ok",23}}; assert(m.at("ok")==23);
    cout << "ACL v1.6 + bits OK\n";
}
