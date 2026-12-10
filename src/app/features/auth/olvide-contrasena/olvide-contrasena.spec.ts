import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { OlvideContrasena } from './olvide-contrasena';

describe('OlvideContrasena', () => {
  let component: OlvideContrasena;
  let fixture: ComponentFixture<OlvideContrasena>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OlvideContrasena],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(OlvideContrasena);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });
});