// Difficult indefinite integrals from published tests and references.
// Each line is an integrand; the heading above it says where it was found.
const TEXT = `
# MIT Integration Bee 2010
(x+1)^2*(x-1)^(1/3)
x*ln(1+1/x)
1/(1+3e^x)
1/(x*(x^5+1))
x^x*(1+ln(x))
ln(ln(x))/x
(1+cot(x))/(1-cot(x))
(cos(x)+x*sin(x))/(x*(x+cos(x)))
1/ln(x)-1/ln(x)^2
# MIT Integration Bee 2011
(x^6-1)/(x^4+x^3-x-1)
2*x/sqrt(1-x^4)
(sin(x)^3+sin(x)^2-2*sin(x)-2)/(sin(x)^2+2*sin(x)+1)
sinh(x)^(-2)
sec(x)^4*tan(x)^2
sqrt(csc(x)-sin(x))
cos(x)^6
1/(1+2x^2+x^4)
cos(ln(x))
1/(9*cos(x)^2+4*sin(x)^2)
1/(x^2*(x^4+1)^(3/4))
1/ln(x)+ln(ln(x))
1/(2+e^x)
sqrt(x/(1-x^3))
4x/(1-x^4)
sin(101x)*sin(x)^99
x*e^(e^(x^2)+x^2)
sqrt((1-x)/(1+x))
# MIT Integration Bee 2012
1/(sqrt(x)-1)
x^(1/4)*ln(x)
1/((1+sqrt(x))*sqrt(x-x^2))
1/(sqrt(x)*(x^(1/4)+1)^10)
1/sqrt(1-4x-x^2)
(x-1)/((x+1)*sqrt(x^3+x^2+x))
cos(x)*ln(x)+sin(x)/x
1/(x^3-x)
x^(-1/2)/(1+x^(1/3))
1/sqrt(2x^2-1)
1/sqrt(e^x-1)
x/(x^4+4)
2/(cos(x)-sin(x))^2
x*cosh(x)/sinh(x)^2
# MIT Integration Bee 2013
sin(x)*sqrt(1+tan(x)^2)
(x^5-x^3+x^2-1)/(x^4-x^3+x-1)
1/(1-e^(-x))
e^(x^(1/4))
cos(x)*cot(x)
sin(x)*ln(sin(x))
sqrt(12-3x^2)
sec(x)^5*tan(x)^3
1/(x*sqrt(x^2-2))
# MIT Integration Bee 2014
sqrt(x)*e^(sqrt(x))
sin(2x)*cos(3x)
x*(1-x)^2014
asinh(x)
1/(x^2-15x-2014)
e^x*(ln(1+x^2)-2*(1+x)*atan(x))
asin(x)^2
sqrt(x^2-1)/x
x*sec(4x)^2
2/(6-11x+6x^2-x^3)
# MIT Integration Bee 2015
cos(x)^4-sin(x)^4
x/sqrt(2+4x)
1/(5+4*sqrt(x)+x)
ln(1+ln(x))/x
e^(3x)*atan(e^x)
(1+e^x)/(1-e^x)
sin(x)*tan(x)^2
# MIT Integration Bee 2016
e^(e^x+e^(-x)+x)-e^(e^x+e^(-x)-x)
ln(ln(x))/(x*ln(x))
(2*e^(x^2)*x+1)*cos(x)-(e^(x^2)+x)*sin(x)
(1+x^(1/2)+x^(1/3))*(1+x^(-1/2)+x^(-1/3))
sin(sin(x))*cos(sin(x))*cos(x)
(cos(x)+sin(x))/x^2+(sin(x)-cos(x))/x
x^3*sqrt(x^2+1)
x/(x^4+x^2+1)
e^(e^(2016x)+6048x)
1/(1-x+x^2-x^3)
# MIT Integration Bee 2018
1/(tan(x)+cot(x))
x^5/(2+x^12)
cos(x)*cosh(x)+sin(x)*sinh(x)
(e^x+cos(x))/(e^x+sin(x))
sin(cos(sin(x)))*sin(sin(x))*cos(x)
1/(1+sin(x))
cos(x)/(1-cos(2x))
e^x*(1/x+ln(x))
tanh(x)^2
(2017x^2016+2018x^2017)/(1+x^4034+2x^4035+x^4036)
(sin(2x)-sin(x)^2)/(cos(2x)-cos(x)^2)
1/(1+x^2)^(3/2)
1/sqrt(x*sqrt(x)-x^2)
(x-1)/(x+x^2*ln(x))
csc(x)*sec(x)
# MIT Integration Bee 2020
ln(2x)/(x*ln(x))
1/(x^2+(x-1)^2)
sin(x)^4*cos(x)^4*(cos(x)+sin(x))*(cos(x)-sin(x))
ln(x^2+1)
x*(1-x)^2020
sec(x)^4*tan(x)/(sec(x)^4+4)
x^(2x)*(2*ln(x)+2)
# MIT Integration Bee 2022
(1+cos(x))/(x+sin(x))
sinh(x)/(cosh(x)-sinh(x))
x/(sqrt(x-1)+sqrt(x+1))
x^3*sin(x^2)
1/cosh(x)^2
x^3/(1+x+x^2/2+x^3/6)
sin(x+sin(x))-sin(x-sin(x))
tan(x)^4*sec(x)^3+tan(x)^2*sec(x)^5
(1+ln(x))*ln(ln(x))
1/(1+sin(x))+1/(1+cos(x))+1/(1+tan(x))+1/(1+cot(x))+1/(1+sec(x))+1/(1+csc(x))
1/sqrt(x-x^2)
1/(1+cos(x)^2)
# MIT Integration Bee 2023
x^(1/ln(x))
sech(x)
e^x/((1+e^x)*ln(1+e^x))
x+sin(x)+x*cos(x)+sin(x)*cos(x)
sin(x)^2+cos(x)^2+tan(x)^2+cot(x)^2+sec(x)^2+csc(x)^2
(2*ln(x)+1)*e^(ln(x)^2)
sin(x)^6+cos(x)^6+3*sin(x)^2*cos(x)^2
(x+e+1)*x^e*e^x
(1+2x^2022)/(x+x^2023)
3*sin(20x)*cos(23x)+20*sin(43x)
sin(x)/(2*e^x+cos(x)+sin(x))
ln(x/π)/ln(x)^(ln(π*e))
# MIT Integration Bee 2024
(x-1)^(ln(x+1))/(x+1)^(ln(x-1))
1/(x*ln(x)+2x)
(cos(x)+cot(x)+csc(x)+1)/(sin(x)+tan(x)+sec(x)+1)
(x^2024-1)/(x^506-1)
csc(x)^2*tan(x)^2024
cos(x)^x*(ln(cos(x))-x*tan(x))
(x+1-e^(-x))*e^(x*e^x)
atan(x)/(1-x^2)+atanh(x)/(1+x^2)
x^4/(3-6x+6x^2-4x^3+2x^4)
# MIT Integration Bee 2025
(x+sqrt(x))/(1+sqrt(x))
(3*sin(x)-sin(3x))^(1/3)
(x*ln(x)*cos(x)-sin(x))/(x*ln(x)^2)
e^(2x)*(x^2+x)/((x*e^x)^4+1)
sec(x)^4-tan(x)^4
sin(4x)*cos(x)/(cos(2x)*sin(x))
sin(x)*sinh(x)
# McGill Calculus II finals (Dobson)
x^3/sqrt(x+1)
sin(x)*ln(cos(x))
sec(2x)^3*tan(2x)^5
atan(sqrt(x))
x^3/sqrt(4-x^2)
x^2*sqrt(x+1)
x*sin(x^2)^3*cos(x^2)^4
cot(2x)^3*csc(2x)^3
sec(x)^2*ln(cot(x))
sec(x)^4*tan(x)^3
x^2/(9-4x^2)^(3/2)
cot(x)^3
sec(x)^6*tan(x)^3
sqrt(9x^2-4)/x
tan(2x)^2*sec(2x)
1/(x^2*sqrt(x^2-1))
x^2*ln(x)^2
cos(ln(x))^2/x
x^3*sqrt(x^2-4)
x^3/sqrt(4x^2-9)
(5x^2-11x+5)/((x-1)^2*(x-2))
x^5/(x^3+1)^(1/3)
x*tan(x)^2
sqrt(x^2+9)
sqrt(x)*cos(sqrt(x))
sin(x/4)^4
tan(2x)^3*sec(2x)^4
tan(x)/ln(sec(x))
atan(x)/x^2
sin(x)*e^(sec(x))/cos(x)^2
tan(2x)^3*sec(2x)^3
sec(x)^4/sqrt(tan(x))
x^2/(x^4-1)
# Wikibooks and Wikipedia
2*sec(ln(x))^2*tan(ln(x))/x
(x+1)/(x*(x+ln(x))^2)
1/(x^2+4)^(3/2)
(cos(x)+2)/(cos(x)+sin(x))
1/(x*sqrt(x^2+4x-4))
x^2/sqrt(-x^2+3x-2)
# Classic challenge integrals
sqrt(tan(x))
1/(2+sin(x))
1/(2+cos(x))
1/(x^4+4)
1/(x^4+1)
# Wikipedia: integrals with no everyday formula
e^(-x^2)
sin(x^2)
cos(x^2)
sin(x)/x
e^(-x)/x
1/ln(x)
e^(e^x)
ln(ln(x))
`
let source = ''
export const PROBLEMS = TEXT.trim().split('\n').flatMap((line) => {
  if (line.startsWith('# ')) {
    source = line.slice(2)
    return []
  }
  return [{ expr: line, source }]
})
