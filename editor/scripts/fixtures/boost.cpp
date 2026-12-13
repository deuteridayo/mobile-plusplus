#include <bits/stdc++.h>
#include <boost/multiprecision/cpp_int.hpp>
#include <boost/rational.hpp>
#include <boost/algorithm/string.hpp>
#include <boost/version.hpp>

int main() {
    boost::multiprecision::cpp_int n = 1;
    n <<= 128;
    boost::rational<int> r(2, 3);
    r += boost::rational<int>(1, 6);
    std::string s = "  boost  ";
    boost::trim(s);
    std::cout << BOOST_LIB_VERSION << '\n' << n << '\n'
              << r.numerator() << '/' << r.denominator() << ' ' << s << '\n';
}
