---
layout: page
title: "Sitemap"
permalink: /sitemap/
---
{% assign b = site.baseurl %}
There is also an [XML version]({{ b }}/sitemap.xml) for robots.

## Pages

* [Home]({{ b }}/)
* [Projects]({{ b }}/portfolio/)
* [Research]({{ b }}/research/)
* [Experience]({{ b }}/experience/)
* [About]({{ b }}/about/)
* [Travel]({{ b }}/travel/)
* [Resume (PDF)]({{ b }}{{ site.author.cv }})

## Projects
{% assign rest = site.portfolio | where_exp: "p", "p.section != 'experience'" | where_exp: "p", "p.top == nil" | sort: "date" | reverse %}{% assign ps = site.portfolio | where_exp: "p", "p.top" | sort: "top" | concat: rest %}
{% for p in ps %}* [{{ site.data.demos[p.demo].name | default: p.title }}]({{ b }}{{ p.url }})
{% endfor %}

## Experience
{% assign es = site.portfolio | concat: site.research | where: "section", "experience" | sort: "date" | reverse %}
{% for p in es %}* [{{ site.data.demos[p.demo].name | default: p.title }}]({{ b }}{{ p.url }})
{% endfor %}

## Research
{% assign rs = site.research | where_exp: "p", "p.section != 'experience'" | sort: "date" | reverse %}
{% for p in rs %}* [{{ site.data.demos[p.demo].name | default: p.title }}]({{ b }}{{ p.url }})
{% endfor %}
