// Difficult definite integrals from published tests and references.
// Each line: integrand | from | to | published value. "div" means it diverges, and an
// empty value means the source prints no answer. G is Catalan's constant, g is Euler's.
const TEXT = `
# MIT Integration Bee 2010
sin(x)*sin(2x)*sin(3x) | 0 | π/2 |
sin(2x)^3*cos(x) | 0 | π/2 |
sin(ln(x))^2 | 0 | 1 |
1/(sin(x)^3*cos(x)^5) | π/4 | π/3 |
1/(x*sqrt(x^4-1)) | 1 | ∞ |
sqrt(tan(x)) | 0 | π/4 |
ln(1+x)/(1+x^2) | 0 | 1 |
x^(1/2)/(x^(1/2)-x^(1/3)) | 64 | 729 |
x^(13/2)*sqrt(1+x^(5/2)) | 0 | 1 |
1/(x^2+1)^2 | 1 | ∞ |
1/(x^4-13x^2+36) | 0 | 1 |
1/(sin(x)+sec(x)) | 0 | π/2 |
1/sqrt(1+e^x+e^(2x)) | 0 | ∞ |
x^3*e^(x^2) | 0 | 1 |
sqrt(x-1)*sqrt(2-x) | 1 | 2 |
# MIT Integration Bee 2011
cos(x)*cos(3x)*cos(5x) | 0 | π |
sqrt(6x-x^2) | 0 | 6 |
(x^3-3x^2+3x-1)/(x^4+4x^3+6x^2+4x+1) | 0 | 1 |
# MIT Integration Bee 2012
sin(acos(x)) | 0 | 1 |
1/(1+sin(x)) | 0 | π/2 |
sqrt(x)/(sqrt(2012-x)+sqrt(x)) | 1 | 2011 |
(x^4+4x^3+6x^2+4x+1)/(x^3-3x^2+3x-1) | -1 | 0 |
x*asin(x)/sqrt(1-x^2) | 0 | 1/2 |
x*(1-x)^99 | 0 | 1 |
sin(4x)/sin(x) | 0 | π/2 |
x^5*sqrt(1+x^3) | 0 | 2 |
(x^7-1)/ln(x) | 0 | 1 |
# MIT Integration Bee 2013
e^(abs(x)) | -1 | 3 | e^3+e-2
x^3-3x^2+3x-1 | 1 | 11 | 2500
sqrt(12-3x^2) | 0 | 2 | pi*sqrt(3)
x+(x-3)^7+sin(x-3) | 0 | 6 | 18
sin(x)^2*cos(x)^2 | 0 | π | pi/8
π*sin(π*sqrt(x))/sqrt(x) | 0 | 441 | 4
1/(1-sin(x)) | -π/4 | π/4 | 2
# MIT Integration Bee 2014
ln(x^2) | 1 | e | 2
sin(x^(1/3)) | -9 | 9 | 0
sqrt(x+sqrt(x^2+1)) | 0 | 1/sqrt(3) | 2/3
abs(1+2*sin(x)) | 0 | 2π | 2*pi/3+4*sqrt(3)
x^2/(x-1) | -1 | 0 | 1/2-log(2)
1/(2+cos(x)) | 0 | 5π/2 | 7*sqrt(3)*pi/9
# MIT Integration Bee 2015
cos(sqrt(x))/sqrt(x) | 0 | 8 |
e^(sin(x))/(tan(x)*csc(x)) | 0 | π/2 |
x*ln(x)^2 | 1 | e |
x/((x-3)*(x+5)^2) | 0 | 2 |
(ln(x)^2-1)/(x*ln(x)^2) | 2 | e |
abs(x-1)/(abs(x-2)+abs(x-3)) | 0 | 4 |
1/(sin(x)^4+cos(x)^4) | 0 | 2π |
# MIT Integration Bee 2016
abs(x^3-x) | -4 | 4 | 113
ln(sqrt(x)) | 1 | e | 1/2
1/(1+tan(x)^2) | 0 | π/3 | pi/6+sqrt(3)/8
asin(x^(1/3)/3) | -27 | 27 | 0
x^3*e^(-x^2) | 0 | ∞ | 1/2
(1-cos(x))/sin(x) | π/3 | π/2 | log(3/2)
1/(2+cosh(x)) | 0 | ∞ | log(2+sqrt(3))/sqrt(3)
# MIT Integration Bee 2018
abs(sin(2018x)) | 0 | 2018π | 4036
cos(x)/(2-cos(x)^2) | 0 | π/2 | pi/4
# MIT Integration Bee 2020
1/(e^x+1) | 0 | ∞ | log(2)
ln(x)*ln(ln(x))/x | e | e^e | (1+e^2)/4
ln((1+x)/(1-x)) | 0 | 1 | log(4)
cos(x)^2020 | 0 | 2π | 2*sqrt(pi)*exp(lgamma(1010.5)-lgamma(1011))
asin(x)/x^3 | 1/sqrt(2) | 1 | 1/2
sin(2x)*cos(cos(x)) | 0 | π/2 | 2*(cos(1)+sin(1)-1)
sin(sin(x)-x) | 0 | 2π |
1/(tan(x)^(sqrt(2020))+1) | 0 | π/2 | pi/4
sqrt(1-x^2) | 0 | 1 | pi/4
x^5*e^(-x^4) | 0 | ∞ | sqrt(pi)/8
# MIT Integration Bee 2022
cos(x+cos(x)) | 0 | π | 0
e^(e^x)-e^(e^x-x) | 0 | 1 | e^(e-1)-e
sqrt(1-sqrt(x)) | 0 | 1 | 8/15
# MIT Integration Bee 2023
x*(x-1)*(x-2)*(x-3)*(x-4)/120 | 0 | 4 | 0
x^2/(2-x^2)+sqrt(2x/(x+1)) | 0 | 1 | 1
x^5+5x^4+10x^3+8x^2+x | -3/2 | -1/2 | 5/6
# MIT Integration Bee 2024
acos(sin(x)) | 0 | 2π | pi^2
(5x^3-3x)^2 | -1 | 1 | 8/7
(sin(x)+cos(x))^11 | 0 | 2π | 0
(sinh(x)+cosh(x))^11 | 0 | 2π | (e^(22*pi)-1)/11
e^(-(x-2024)^2/4) | -∞ | ∞ | 2*sqrt(pi)
(1-1/x^2)*e^(e^(x+1/x)) | 1/e | e | 0
# MIT Integration Bee 2025
ln(x^(ln(x^x)))/x^2 | 1 | e^e | e^3/3
cos(20x)*sin(25x) | -π/2 | π/2 | 0
sin(x)*cos(x)*tan(x)*cot(x)*sec(x)*csc(x) | 0 | 2π | 2*pi
2^(x-1)+ln(2x)/ln(2) | 1 | 2 | 3
x^2024*(1-x^2025)^2025 | 0 | 1 | 1/(2025*2026)
x*(x-1/2)*(x-1) | 0 | 10 | 2025
sqrt(x*(1-x)) | 0 | 1 | pi/8
sin(x)*cos(π/3-x) | 0 | π/3 | pi/(4*sqrt(3))
# McGill Calculus II finals (Dobson)
(x^2+1)/sqrt(x-1) | 1 | 5 | 472/15
1/sqrt(x-1) | 1 | 2 | 2
x^2*sqrt(2-x) | 1 | 2 | 142/105
1/(4-x^2)^(3/2) | 0 | sqrt(3) | sqrt(3)/4
1/(x+2)^2 | -2 | 2 | div
(x+1)*sqrt(2x-1) | 1 | 5 | 186/5
1/(x-1)^2 | 0 | 3 | div
1/(2x-1)^(3/2) | 1 | ∞ | 1
1/(x*sqrt(x^2-9)) | 6 | ∞ | pi/18
1/(x^2-4x+4) | 0 | 5 | div
sin(x)*ln(sec(x)) | 0 | π/4 | 1-(1+log(sqrt(2)))/sqrt(2)
1/(x^2+4) | 2*sqrt(3) | ∞ | pi/12
sin(x)^3/cos(x)^4 | 0 | π/4 | (2-sqrt(2))/3
1/sqrt(e^x) | 0 | ∞ | 2
1/(x^2-4)^(3/2) | sqrt(5) | sqrt(20) | sqrt(5)/8
x*e^(2x) | -∞ | 0 | -1/4
1/(2x+1)^3 | -1 | 1 | div
ln(x)*sqrt(x*ln(x)-x) | e | e^2 | 2*e^3/3
x*e^(-abs(x)) | -∞ | ∞ | 0
1/sqrt(9-2x^2) | 0 | 3/2 | pi/(4*sqrt(2))
(x+1)*e^(-x) | 0 | ∞ | 2
acos(x)/sqrt(1-x^2) | 1/sqrt(2) | sqrt(3)/2 | 5*pi^2/288
x^2/(25-9x^2)^(3/2) | 0 | 1 | (3/4-asin(3/5))/27
1/(x-1)^(2/3) | 0 | 2 | 6
(1-x)*sqrt(2-x^2) | 1/sqrt(2) | sqrt(2) | pi/3-sqrt(3)/4*(1+sqrt(2))
atan(x)/(x^2+1) | 1 | ∞ | 3*pi^2/32
1/(3x-1)^(2/3) | 0 | 1 | 1+cbrt(2)
# Wikipedia: List of definite integrals
1/(1+x^3) | 0 | ∞ | pi/(3*sin(pi/3))
1/(1+x^5) | 0 | ∞ | pi/(5*sin(pi/5))
1/(sqrt(x)*(1+x)) | 0 | ∞ | pi
x^(-1/3)/(1+x) | 0 | ∞ | pi/sin(2*pi/3)
x^2/(1+x^4) | 0 | ∞ | pi/(4*sin(3*pi/4))
x^3*sqrt(1-x^4) | 0 | 1 | 1/6
sin(3x)*cos(2x) | 0 | π | 6/5
sin(x)^10 | 0 | π/2 | 63*pi/512
cos(x)^9 | 0 | π/2 | 128/315
sin(3x)*cos(x)/x | 0 | ∞ | pi/2
sin(2x)*sin(3x)/x^2 | 0 | ∞ | pi
sin(x)^2/x^2 | 0 | ∞ | pi/2
(1-cos(3x))/x^2 | 0 | ∞ | 3*pi/2
(cos(x)-cos(2x))/x | 0 | ∞ | log(2)
(cos(x)-cos(3x))/x^2 | 0 | ∞ | pi
cos(x)/(x^2+1) | 0 | ∞ | pi/(2*e)
x*sin(2x)/(x^2+9) | 0 | ∞ | pi/2*e^(-6)
sin(x)/(x*(x^2+1)) | 0 | ∞ | pi/2*(1-1/e)
1/(5+3*sin(x)) | 0 | 2π | pi/2
1/(5+4*cos(x)) | 0 | π/2 | acos(4/5)/3
1/(2+cos(x))^2 | 0 | 2π | 4*pi/3^(3/2)
1/(5/4-cos(x)) | 0 | 2π | 8*pi/3
cos(3x)/(5/4-cos(x)) | 0 | π | pi/6
x*sin(x)/(5/4-cos(x)) | 0 | π | 2*pi*log(3/2)
sin(x^3) | 0 | ∞ | gamma(1/3)*sin(pi/6)/3
sin(x)/sqrt(x) | 0 | ∞ | sqrt(pi/2)
# Wikipedia: Dirichlet, Frullani and Gaussian integrals
sin(x)/x | 0 | ∞ | pi/2
sin(x)/x | -∞ | ∞ | pi
e^(-2x)*sin(x)/x | 0 | ∞ | pi/2-atan(2)
sin(7x)/sin(x) | 0 | π/2 | pi/2
(e^(-x)-e^(-3x))/x | 0 | ∞ | log(3)
(atan(3x)-atan(x))/x | 0 | ∞ | pi/2*log(3)
e^(-x^2) | -∞ | ∞ | sqrt(pi)
e^(-(2x^2-4x+1)) | -∞ | ∞ | sqrt(pi/2)*e
x^4*e^(-x^2) | 0 | ∞ | 3*sqrt(pi)/8
x^5*e^(-2x^2) | 0 | ∞ | 1/8
x^2*e^(-x^3) | 0 | ∞ | 1/3
cos(x^2) | 0 | ∞ | sqrt(2*pi)/4
sin(x^2) | 0 | ∞ | sqrt(2*pi)/4
# Wikipedia: 22/7 exceeds π
x^4*(1-x)^4/(1+x^2) | 0 | 1 | 22/7-pi
x^4*(1-x)^4 | 0 | 1 | 1/630
x^8*(1-x)^8*(25+816x^2)/(3164*(1+x^2)) | 0 | 1 | 355/113-pi
# Wikipedia: Leibniz integral rule
ln(5-4*cos(x)) | 0 | π | 2*pi*log(2)
1/(4*cos(x)^2+9*sin(x)^2) | 0 | π/2 | pi/12
1/(4*cos(x)^2+sin(x)^2)^2 | 0 | π/2 | 5*pi/32
e^(cos(x))*cos(sin(x)) | 0 | 2π | 2*pi
(x-1)/ln(x) | 0 | 1 | log(2)
ln(1+x^2)/(1+x^2) | 0 | ∞ | pi*log(2)
x/tan(x) | 0 | π/2 | pi*log(2)/2
# Wikipedia: Polylogarithm (Bose and Fermi integrals)
x/(e^x-1) | 0 | ∞ | pi^2/6
x^3/(e^x-1) | 0 | ∞ | pi^4/15
x/(e^x+1) | 0 | ∞ | pi^2/12
ln(1-x)/x | 0 | 1 | -pi^2/6
ln(x)/(1+x) | 0 | 1 | -pi^2/12
# Wikipedia: Euler's constant
e^(-x)*ln(x) | 0 | ∞ | -g
ln(ln(1/x)) | 0 | 1 | -g
1/ln(x)+1/(1-x) | 0 | 1 | g
e^(-x^2)*ln(x) | 0 | ∞ | -(g+2*log(2))*sqrt(pi)/4
e^(-x)*ln(x)^2 | 0 | ∞ | g^2+pi^2/6
# Wikipedia: Catalan's constant
ln(x)/(1+x^2) | 1 | ∞ | G
-ln(x)/(1+x^2) | 0 | 1 | G
x/(2*sin(x)) | 0 | π/2 | G
ln(cot(x)) | 0 | π/4 | G
acos(x)/sqrt(1+x^2) | 0 | 1 | G
atan(x)/x | 0 | 1 | G
x/(2*cosh(x)) | 0 | ∞ | G
# Classic challenge integrals
ln(sin(x)) | 0 | π/2 | -pi/2*log(2)
x*sin(x)/(1+cos(x)^2) | 0 | π | pi^2/4
ln(1+tan(x)) | 0 | π/4 | pi*log(2)/8
ln(x)/(1+x^2) | 0 | ∞ | 0
1/(1+sqrt(tan(x))) | 0 | π/2 | pi/4
cos(x)/(1+e^x) | -1 | 1 | sin(1)
e^(-x^2-1/x^2) | 0 | ∞ | sqrt(pi)/(2*e^2)
e^(-x^2)*cos(x) | 0 | ∞ | sqrt(pi)/(2*e^(1/4))
ln(x)*ln(1-x) | 0 | 1 | 2-pi^2/6
`
let source = ''
export const PROBLEMS = TEXT.trim().split('\n').flatMap((line) => {
  if (line.startsWith('# ')) {
    source = line.slice(2)
    return []
  }
  const [expr, lower, upper, value] = line.split(' | ').map((s) => s.trim().replace(/\s*\|$/, ''))
  return [{ expr, lower, upper, value: value || null, source }]
})
